import { createHmac } from "node:crypto";
import { getPayloadFromClientToken } from "@vercel/blob/client";
import sharp from "sharp";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { POST } from "@/app/api/media/completed/route";
import { blobTokens } from "@/server/env";
import { mediaAvailable, mediaStorage } from "@/server/media/storage";
import { Asset } from "@/server/models/asset";
import { connectDatabase } from "@/server/database";
import { setUpTestDatabase } from "../setup/database";

// The real library and its real signatures, with only the network replaced.
// The keys are made up and assembled here so that no scanner mistakes them.
const key = (store: string) => ["vercel", "blob", "rw", store, "secret"].join("_");
const PRIVATE = key("storeprivate");
const PUBLIC = key("storepublic");
const ID = "a".repeat(24);
const KEY = `originals/${ID}.jpg`;

type Call = { url: URL; method: string; headers: Headers };
let calls: Call[] = [];
let files: Map<string, Buffer>;

setUpTestDatabase();
beforeEach(async () => {
  calls = [];
  files = new Map();
  vi.stubEnv("BLOB_PRIVATE_READ_WRITE_TOKEN", PRIVATE);
  vi.stubEnv("BLOB_PUBLIC_READ_WRITE_TOKEN", PUBLIC);
  vi.stubGlobal("fetch", async (input: string | URL, init: RequestInit = {}) => {
    const url = new URL(input);
    const method = init.method ?? "GET";
    calls.push({ url, method, headers: new Headers(init.headers) });
    if (url.hostname.endsWith(".blob.vercel-storage.com")) {
      const file = files.get(url.pathname.slice(1));
      return new Response(file && new Uint8Array(file), { status: file ? 200 : 404 });
    }
    if (method === "PUT") {
      const pathname = url.searchParams.get("pathname");
      return Response.json({ url: `https://storepublic.public.blob.vercel-storage.com/${pathname}`, pathname });
    }
    if (method === "POST") return Response.json({});
    const pathname = url.searchParams.get("url") ?? "";
    const file = files.get(pathname);
    return file
      ? Response.json({ pathname, size: file.length, uploadedAt: new Date() })
      : Response.json({ error: { code: "not_found" } }, { status: 404 });
  });
  await connectDatabase();
  await Asset.deleteMany();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const bearer = (call: Call) => call.headers.get("authorization");

test("each store is used only with its own key", async () => {
  const storage = await mediaStorage();
  const body = Buffer.from("x");
  await storage.write(KEY, body, "image/jpeg");
  await storage.publish("photos/a.jpg", body, "image/jpeg");
  await storage.remove(KEY);
  await storage.unpublish("photos/a.jpg");
  expect(calls.map(bearer)).toEqual(
    [PRIVATE, PUBLIC, PRIVATE, PUBLIC].map((token) => `Bearer ${token}`),
  );
  expect(calls[0].headers.get("x-vercel-blob-access")).toBe("private");
  expect(calls[1].headers.get("x-vercel-blob-access")).toBe("public");
  expect(calls[1].headers.get("x-allow-overwrite")).not.toBe("1");
});

test("private files are read with authorisation from the private store", async () => {
  files.set(KEY, Buffer.from("private"));
  const storage = await mediaStorage();
  expect(await storage.size(KEY)).toBe(7);
  expect(String(await storage.read(KEY))).toBe("private");
  expect(calls[1].url.hostname).toBe("storeprivate.private.blob.vercel-storage.com");
  expect(bearer(calls[1])).toBe(`Bearer ${PRIVATE}`);
  expect(await storage.size("originals/none.jpg")).toBeNull();
  expect(await storage.read("originals/none.jpg")).toBeNull();
});

test("an upload grant covers one file, type and size, for a limited time", async () => {
  vi.stubEnv("VERCEL_URL", "preview.example.test");
  const expiresAt = new Date(Date.now() + 60_000);
  const grant = await (await mediaStorage()).grantUpload({
    id: ID,
    key: KEY,
    contentType: "image/jpeg",
    size: 1234,
    expiresAt,
  });
  if (grant.via !== "blob") throw new Error("Expected a Blob grant");
  expect(grant.token).not.toContain("secret");
  expect(getPayloadFromClientToken(grant.token)).toEqual({
    pathname: KEY,
    allowedContentTypes: ["image/jpeg"],
    maximumSizeInBytes: 1234,
    validUntil: expiresAt.getTime(),
    addRandomSuffix: false,
    allowOverwrite: false,
    onUploadCompleted: {
      callbackUrl: "https://preview.example.test/api/media/completed",
      tokenPayload: ID,
    },
  });
});

test("one missing, malformed or shared key switches storage off", async () => {
  // Also proves that local files do not stand in for Blob in production.
  vi.stubEnv("NODE_ENV", "production");
  for (const value of ["", "wrong", key("storeprivate"), key("STOREPRIVATE")]) {
    vi.stubEnv("BLOB_PUBLIC_READ_WRITE_TOKEN", value);
    expect(blobTokens()).toBeNull();
    expect(mediaAvailable()).toBe(false);
    await expect(mediaStorage()).rejects.toThrow("not set up");
  }
});

function completion({ id = ID, pathname = KEY, type = "blob.upload-completed", secret = PRIVATE } = {}) {
  const body = JSON.stringify({
    type,
    payload: {
      pathname,
      clientPayload: null,
      multipart: false,
      blob: { url: "https://elsewhere.example.test/x.jpg", pathname, contentType: "image/jpeg" },
      tokenPayload: id,
    },
  });
  const signature = createHmac("sha256", secret).update(body).digest("hex");
  return (change: { body?: string; signature?: string } = {}) =>
    POST(
      new Request("https://site.example.test/api/media/completed", {
        method: "POST",
        body: change.body ?? body,
        headers: { "x-vercel-signature": change.signature ?? signature },
      }),
    ).then((response) => response.status);
}

async function pendingUpload() {
  const file = await sharp({
    create: { width: 900, height: 900, channels: 3, background: "#1d4f91" },
  })
    .jpeg()
    .toBuffer();
  await Asset.create({
    _id: ID,
    kind: "photo",
    storageKey: KEY,
    contentType: "image/jpeg",
    sizeBytes: file.length,
    uploadExpiresAt: new Date(Date.now() + 60_000),
  });
  return file;
}
const state = async () => (await Asset.findById(ID).lean())?.state;

test("forged and unsolicited completion messages change nothing", async () => {
  files.set(KEY, await pendingUpload());
  const send = completion();
  expect(await send({ signature: "" })).toBe(400);
  expect(await send({ signature: "0".repeat(64) })).toBe(400);
  expect(await send({ body: "not json" })).toBe(400);
  expect(await send({ body: "x".repeat(20_000) })).toBe(413);
  // Signed with the public store's key.
  expect(await completion({ secret: PUBLIC })()).toBe(400);
  // Correctly signed, but about something this site did not ask for.
  expect(await completion({ id: "b".repeat(24) })()).toBe(400);
  expect(await completion({ id: "" })()).toBe(400);
  expect(await completion({ pathname: "originals/other.jpg" })()).toBe(400);
  expect(await completion({ type: "blob.generate-client-token" })()).toBe(400);
  expect(await state()).toBe("pending");
});

test("a signed completion quarantines the file once", async () => {
  files.set(KEY, await pendingUpload());
  const send = completion();
  expect(await send()).toBe(204);
  const first = await Asset.findById(ID).lean();
  expect(first).toMatchObject({ state: "quarantined", publicUrl: null, publicKey: null });
  expect(await send()).toBe(204);
  expect(await Asset.findById(ID).lean()).toEqual(first);
  // Nothing went to the public store, and the address in the message was ignored.
  expect(calls.some((call) => bearer(call) === `Bearer ${PUBLIC}`)).toBe(false);
  expect(calls.some((call) => call.url.hostname.includes("elsewhere"))).toBe(false);
});

test("a storage failure asks the provider to send the message again", async () => {
  files.set(KEY, await pendingUpload());
  const working = globalThis.fetch;
  vi.stubGlobal("fetch", async (input: string, init: RequestInit) =>
    String(input).includes(".private.")
      ? new Response(null, { status: 502 })
      : working(input, init),
  );
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  expect(await completion()()).toBe(500);
  expect(log).toHaveBeenCalled();
  expect(await state()).toBe("pending");
  vi.stubGlobal("fetch", working);
  expect(await completion()()).toBe(204);
  expect(await state()).toBe("quarantined");
  log.mockRestore();
});

test("without both stores the completion address does not exist", async () => {
  vi.stubEnv("BLOB_PUBLIC_READ_WRITE_TOKEN", "");
  expect(await completion()()).toBe(404);
});
