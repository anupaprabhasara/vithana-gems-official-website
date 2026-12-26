import { getPayloadFromClientToken } from "@vercel/blob/client";
import sharp from "sharp";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { PUT as putPart } from "@/app/api/admin/media/[id]/upload/route";
import * as media from "@/server/admin/media";
import { connectDatabase } from "@/server/database";
import { fileSize, readFile, removeFile, writeFile } from "@/server/media/storage";
import { Asset } from "@/server/models/asset";
import { FileChunk } from "@/server/models/file-chunk";
import { readPublicPhoto } from "@/server/photos";
import { blobStore, TOKEN } from "../setup/blob";
import { setUpTestDatabase } from "../setup/database";

vi.mock("@/server/admin/access", () => ({ requireAdmin: async () => {} }));
const { calls, files } = blobStore;

setUpTestDatabase();
beforeEach(async () => {
  await connectDatabase();
  await Asset.deleteMany();
  blobStore.open();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const picture = () =>
  sharp({ create: { width: 900, height: 900, channels: 3, background: "#1d4f91" } })
    .jpeg()
    .toBuffer();
const request = (size: number) =>
  media.requestUpload({
    kind: "photo",
    fileName: "stone.jpg",
    type: "image/jpeg",
    size,
    gem: null,
    replaces: null,
  });

test("files are written, read and removed privately with the store's own key", async () => {
  await writeFile("clean/a.jpg", Buffer.from("private"));
  expect(calls[0].headers.get("x-vercel-blob-access")).toBe("private");
  expect(await fileSize("clean/a.jpg")).toBe(7);
  expect(String(await readFile("clean/a.jpg"))).toBe("private");
  await removeFile("clean/a.jpg");
  expect(await fileSize("clean/a.jpg")).toBeNull();
  expect(await readFile("clean/a.jpg")).toBeNull();
  for (const { headers } of calls) expect(headers.get("authorization")).toBe(`Bearer ${TOKEN}`);
  expect(await FileChunk.countDocuments()).toBe(0);
});

test("a permission covers one file, type and size, for a limited time", async () => {
  const { id, grant } = await request(1234);
  const asset = (await Asset.findById(id).lean())!;
  expect(grant!.token).not.toContain("secret");
  expect(getPayloadFromClientToken(grant!.token)).toMatchObject({
    pathname: asset.storageKey,
    allowedContentTypes: ["image/jpeg"],
    maximumSizeInBytes: 1234,
    validUntil: asset.uploadExpiresAt!.getTime(),
    addRandomSuffix: false,
    allowOverwrite: false,
  });
});

test("a photograph goes from upload to visitor and away again", async () => {
  const file = await picture();
  const { id, grant } = await request(file.length);
  expect((await media.finishUpload(id)).state).toBe("not-uploaded");
  files.set(grant!.pathname, file);
  expect((await media.finishUpload(id)).state).toBe("quarantined");
  const { revision } = (await Asset.findById(id).lean())!;
  await media.approveAsset(id, { revision, alt: "A blue stone", confirmed: true });
  const { publicKey, cleanKey } = (await Asset.findById(id).lean())!;
  expect(await readPublicPhoto(`${publicKey}.jpg`)).toEqual(files.get(cleanKey!));
  await media.withdrawAsset(id, revision + 1);
  expect(await readPublicPhoto(`${publicKey}.jpg`)).toBeNull();
});

test("a storage failure leaves the upload open for another check", async () => {
  const file = await picture();
  const { id, grant } = await request(file.length);
  files.set(grant!.pathname, file);
  const working = globalThis.fetch;
  vi.stubGlobal("fetch", async (input: string, init: RequestInit) =>
    String(input).includes(".private.") ? new Response(null, { status: 502 }) : working(input, init),
  );
  await expect(media.finishUpload(id)).rejects.toThrow();
  expect((await Asset.findById(id).lean())!.state).toBe("pending");
  vi.stubGlobal("fetch", working);
  expect((await media.finishUpload(id)).state).toBe("quarantined");
});

test("a missing or malformed key refuses uploads and opens no record", async () => {
  for (const value of ["", "wrong"]) {
    vi.stubEnv("BLOB_PRIVATE_READ_WRITE_TOKEN", value);
    await expect(request(1234)).rejects.toThrow("not set up");
  }
  expect(await Asset.countDocuments()).toBe(0);
  expect(calls).toEqual([]);
});

test("the local upload address is closed when Blob is in use", async () => {
  const { id } = await request(4);
  const response = await putPart(
    new Request("http://localhost/?part=0", { method: "PUT", body: "file" }),
    { params: Promise.resolve({ id }) },
  );
  expect(response.status).toBe(404);
});

test("a database on this computer never uses the real store", async () => {
  vi.stubEnv("MONGODB_URI", "mongodb://127.0.0.1:27117/vithana_dev");
  await writeFile("clean/b.jpg", Buffer.from("local"));
  expect(String(await readFile("clean/b.jpg"))).toBe("local");
  expect((await request(1234)).grant).toBeNull();
  await removeFile("clean/b.jpg");
  expect(calls).toEqual([]);
});
