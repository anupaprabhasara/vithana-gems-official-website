import { Types } from "mongoose";
import sharp from "sharp";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { GET as getFile } from "@/app/api/admin/media/[id]/file/route";
import { PUT as putPart } from "@/app/api/admin/media/[id]/upload/route";
import { GET as getReport } from "@/app/api/gems/[slug]/report/route";
import { GET as getPhoto } from "@/app/photos/[file]/route";
import { mediaRules, UPLOAD_PART, type AssetKind } from "@/lib/media";
import { updateGem } from "@/server/admin/gems";
import * as media from "@/server/admin/media";
import { findPublicGem } from "@/server/gems";
import { fileSize, readFile, writeFile } from "@/server/media/storage";
import { Asset } from "@/server/models/asset";
import { FileChunk } from "@/server/models/file-chunk";
import { Gem } from "@/server/models/gem";
import { readPublicPhoto } from "@/server/photos";
import { resetDatabase, seedDemoData } from "../../scripts/fixtures";
import { setUpTestDatabase } from "../setup/database";

const access = vi.hoisted(() => ({ allowed: true }));
vi.mock("@/server/admin/access", () => {
  class AdminAccessError extends Error {}
  return {
    AdminAccessError,
    requireAdmin: async () => {
      if (!access.allowed) throw new AdminAccessError("refused");
    },
  };
});

setUpTestDatabase();
beforeEach(async () => {
  await resetDatabase();
  await seedDemoData();
});
afterEach(() => {
  access.allowed = true;
  vi.restoreAllMocks();
});

const load = async (reference: string) => (await Gem.findOne({ reference }).lean())!;
const asset = async (id: string) => (await Asset.findById(id).lean())!;
const address = ({ publicKey }: { publicKey: string | null }) => `/photos/${publicKey}.jpg`;
const publicFile = (publicKey: string) => readPublicPhoto(`${publicKey}.jpg`);
const gallery = async (reference: string) => (await load(reference)).gallery.map(String);
const picture = (colour = "#1d4f91") =>
  sharp({ create: { width: 900, height: 900, channels: 3, background: colour } })
    .jpeg()
    .toBuffer();

type Options = { kind?: AssetKind; gem?: string; replaces?: string; type?: string; size?: number };
async function request(file: Buffer, options: Options = {}) {
  const { gem, kind = "photo", replaces = null, type = "image/jpeg", size = file.length } = options;
  const { id } = await media.requestUpload({
    kind,
    fileName: "My stone.jpg",
    type,
    size,
    gem: gem ? String((await load(gem))._id) : null,
    replaces,
  });
  return id;
}
async function upload(options: Options = {}, file?: Buffer) {
  const body = file ?? (await picture());
  const id = await request(body, options);
  await writeFile((await asset(id)).storageKey, body);
  return { id, result: await media.finishUpload(id) };
}
const approve = async (id: string, alt: string | null = "A blue stone") =>
  media.approveAsset(id, { revision: (await asset(id)).revision, alt, confirmed: true });
const withdraw = async (id: string) => media.withdrawAsset(id, (await asset(id)).revision);
const report = (slug: string) =>
  getReport(new Request("http://localhost/"), { params: Promise.resolve({ slug }) });
const publicPhotos = async (slug: string) => {
  const found = await findPublicGem(slug);
  if (found?.kind !== "gem") throw new Error("Not public");
  return found.gem.gallery.map((photo) => photo.url);
};

test("every operation refuses an unauthorised caller", async () => {
  const id = String((await load("VG-001")).cover);
  const before = await Asset.find().lean();
  access.allowed = false;
  const operations = Object.entries(media).filter(([, value]) => typeof value === "function");
  expect(operations.length).toBeGreaterThan(10);
  for (const [name, operation] of operations) {
    await expect((operation as (id: string) => Promise<unknown>)(id), name).rejects.toThrow("refused");
  }
  access.allowed = true;
  expect(await Asset.find().lean()).toEqual(before);
});

test("an upload stays private until it is approved", async () => {
  const { id, result } = await upload({ gem: "VG-001" });
  expect(result).toEqual({ state: "quarantined", problem: null });
  expect((await gallery("VG-001")).at(-1)).toBe(id);
  expect(await publicPhotos("demo-blue-sapphire")).toHaveLength(3);

  const { revision } = await asset(id);
  const input = { revision, alt: "A blue stone", confirmed: true };
  await expect(media.approveAsset(id, { ...input, confirmed: false })).rejects.toThrow("Confirm");
  await expect(media.approveAsset(id, { ...input, alt: " " })).rejects.toThrow("Describe");
  await expect(media.approveAsset(id, { ...input, revision: 9 })).rejects.toThrow("changed elsewhere");
  expect((await asset(id)).publicKey).toBeNull();

  await media.approveAsset(id, input);
  const approved = await asset(id);
  expect(await publicPhotos("demo-blue-sapphire")).toContain(address(approved));
  // What was reviewed is exactly what was published.
  expect(await publicFile(approved.publicKey!)).toEqual(
    await readFile(approved.cleanKey!),
  );
  const found = JSON.stringify(await findPublicGem("demo-blue-sapphire"));
  expect(found).not.toMatch(/originals\/|clean\/|My stone|fileName|problem/);
});

test("two approvals at once publish one file", async () => {
  const { id } = await upload();
  const results = await Promise.allSettled([approve(id), approve(id)]);
  expect(results.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
  const { publicKey, state } = await asset(id);
  expect(state).toBe("approved");
  expect(await publicFile(publicKey!)).not.toBeNull();
});

test("a refused file never enters the listing", async () => {
  const before = await gallery("VG-006");
  const { id, result } = await upload({ gem: "VG-006" }, Buffer.from("<script>"));
  expect(result).toMatchObject({ state: "rejected", problem: expect.stringContaining("type") });
  expect(await gallery("VG-006")).toEqual(before);
  await expect(approve(id)).rejects.toThrow("changed elsewhere");
  expect(await media.readAssetFile(id, "original")).toBeNull();
  await expect(media.attachAsset(id, "VG-006")).rejects.toThrow("cannot be used");
});

test("a file of another size than announced is refused", async () => {
  const file = await picture();
  const { result } = await upload({ size: file.length + 1 }, file);
  expect(result.state).toBe("rejected");
});

test("requests beyond the limits open no record", async () => {
  const file = await picture();
  const count = await Asset.countDocuments();
  const { maxBytes } = mediaRules.photo;
  await expect(request(file, { size: maxBytes + 1 })).rejects.toThrow("larger");
  await expect(request(file, { type: "image/gif" })).rejects.toThrow("not accepted");
  await expect(request(file, { gem: "VG-007" })).rejects.toThrow("no longer be changed");
  const { _id, gallery: photos } = await load("VG-006");
  await Gem.updateOne({ _id }, { $set: { gallery: [...photos, ...Array(28).fill(photos[0])] } });
  await expect(request(file, { gem: "VG-006" })).rejects.toThrow("30 photographs");
  expect(await Asset.countDocuments()).toBe(count);
});

test("an interrupted upload can be checked again, and repeats change nothing", async () => {
  const file = await picture();
  const id = await request(file, { gem: "VG-006" });
  expect((await media.finishUpload(id)).state).toBe("not-uploaded");
  expect((await asset(id)).state).toBe("pending");
  await writeFile((await asset(id)).storageKey, file);
  // Several checks may run at once.
  await Promise.all([media.finishUpload(id), media.finishUpload(id), media.finishUpload(id)]);
  const { revision } = await load("VG-006");
  expect((await gallery("VG-006")).filter((item) => item === id)).toHaveLength(1);

  // Once removed by the owner, a late check does not put it back.
  const kept = (await gallery("VG-006")).filter((item) => item !== id);
  await updateGem(String((await load("VG-006"))._id), revision, { gallery: kept });
  expect((await media.finishUpload(id)).state).toBe("quarantined");
  expect(await gallery("VG-006")).toEqual(kept);
});

test("a file that arrives after cancelling is ignored", async () => {
  const file = await picture();
  const id = await request(file, { gem: "VG-006" });
  await media.cancelUpload(id);
  expect(await media.openUpload(id)).toBeNull();
  await writeFile((await asset(id)).storageKey, file);
  expect((await media.finishUpload(id)).state).toBe("rejected");
  expect(await gallery("VG-006")).not.toContain(id);
});

test("photographs keep the order and cover the owner saves", async () => {
  const { _id, revision } = await load("VG-001");
  const [first, second, third] = await gallery("VG-001");
  await updateGem(String(_id), revision, { gallery: [third, first, second], cover: second });
  const urls = await Promise.all([third, first, second].map(async (id) => address(await asset(id))));
  expect(await publicPhotos("demo-blue-sapphire")).toEqual(urls);
  const found = await findPublicGem("demo-blue-sapphire");
  expect(found).toMatchObject({ gem: { cover: { url: urls[2] } } });
});

test("a replacement takes over only when approved, and only in its listing", async () => {
  const [cover, ...others] = await gallery("VG-001");
  await media.attachAsset(cover, "VG-002");
  const { id } = await upload({ gem: "VG-001", replaces: cover });
  expect(await gallery("VG-001")).toEqual([cover, ...others]);
  expect((await media.getGemMedia(String((await load("VG-001"))._id)))?.waiting).toMatchObject([{ id }]);

  await approve(id);
  expect(await gallery("VG-001")).toEqual([id, ...others]);
  expect(String((await load("VG-001")).cover)).toBe(id);
  // The other listing still shows the old photograph.
  expect(await gallery("VG-002")).toContain(cover);
  expect(await publicPhotos("demo-tied-price")).toContain(address(await asset(cover)));
});

test("withdrawing closes the public address, and approval opens a new one", async () => {
  const [cover, second] = await gallery("VG-001");
  await expect(withdraw(cover)).rejects.toThrow("cover of VG-001");
  const { publicKey } = await asset(second);
  await withdraw(second);
  expect(await publicFile(publicKey!)).toBeNull();
  expect(await publicPhotos("demo-blue-sapphire")).toHaveLength(2);
  expect(await readFile((await asset(second)).storageKey)).not.toBeNull();

  await approve(second);
  const again = await asset(second);
  expect(again.publicKey).not.toBe(publicKey);
  expect(await publicFile(publicKey!)).toBeNull();
  expect(await publicPhotos("demo-blue-sapphire")).toHaveLength(3);
});

test("refusing a photograph takes it out of the draft", async () => {
  const id = (await gallery("VG-006")).at(-1)!;
  await media.rejectAsset(id, { revision: 1, reason: "Out of focus" });
  expect(await gallery("VG-006")).not.toContain(id);
  expect(await asset(id)).toMatchObject({ state: "rejected", problem: "Out of focus" });
});

test("a report is served only while listing and approval both hold", async () => {
  const slug = "demo-blue-sapphire";
  const response = await report(slug);
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(response.headers.get("content-type")).toBe("image/jpeg");
  const gem = await load("VG-001");
  const id = String(gem.reportAsset);
  // The reviewed copy, never the original.
  expect(Buffer.from(await response.arrayBuffer())).toEqual(
    await readFile((await asset(id)).cleanKey!),
  );
  expect((await asset(id)).publicKey).toBeNull();

  // No report, a draft, an archived gem, an unknown one, and a path.
  for (const other of ["demo-tied-price", "demo-hidden-draft", "demo-archived", "none", "../x"]) {
    expect((await report(other)).status, other).toBe(404);
  }
  for (const publication of ["draft", "archived"]) {
    await Gem.updateOne({ _id: gem._id }, { $set: { publication } });
    expect((await report(slug)).status, publication).toBe(404);
  }
  await Gem.updateOne({ _id: gem._id }, { $set: { publication: "published" } });
  await withdraw(id);
  expect((await report(slug)).status).toBe(404);
  expect(await findPublicGem(slug)).toMatchObject({ gem: { report: null } });
});

test("a new report replaces the old one only after approval", async () => {
  const old = String((await load("VG-001")).reportAsset);
  const { id } = await upload({ kind: "certificate", gem: "VG-001" });
  expect(String((await load("VG-001")).reportAsset)).toBe(old);
  await approve(id, null);
  expect(String((await load("VG-001")).reportAsset)).toBe(id);
  expect((await asset(id)).publicKey).toBeNull();
});

test("a private document is never offered as a report", async () => {
  const file = Buffer.from("%PDF-1.7\n1 0 obj\n%%EOF\n");
  const { id, result } = await upload({ kind: "document", type: "application/pdf" }, file);
  expect(result.state).toBe("quarantined");
  await approve(id, null);
  expect(await asset(id)).toMatchObject({ cleanKey: null, publicKey: null });
  const { _id, revision } = await load("VG-002");
  await expect(updateGem(String(_id), revision, { reportAsset: id })).rejects.toThrow("could not be found");
  await Gem.updateOne({ _id }, { $set: { reportAsset: id, lab: "Demo", reportNumber: "1" } });
  expect((await report("demo-tied-price")).status).toBe(404);
});

test("cleaning up deletes only old files that no gem uses", async () => {
  const [, used, spare] = await gallery("VG-001");
  const { _id, revision } = await load("VG-001");
  await updateGem(String(_id), revision, { gallery: (await gallery("VG-001")).filter((id) => id !== spare) });
  await withdraw(used);
  await withdraw(spare);
  expect(await media.listCleanup()).toEqual([]);
  const old = new Date(Date.now() - (media.KEEP_DAYS + 1) * 86_400_000);
  await Asset.collection.updateMany({ state: "withdrawn" }, { $set: { updatedAt: old } });
  expect((await media.listCleanup()).map(({ id }) => id)).toEqual([spare]);

  const { storageKey, cleanKey } = await asset(spare);
  const approved = String((await load("VG-002")).cover);
  // The first removal fails, so the record stays for another try.
  const failure = vi.spyOn(FileChunk, "deleteMany").mockRejectedValueOnce(new Error("offline"));
  await expect(media.deleteUnused([spare])).rejects.toThrow("offline");
  failure.mockRestore();
  expect((await media.listCleanup()).map(({ id }) => id)).toEqual([spare]);
  expect(await media.deleteUnused([spare, used, approved])).toBe(1);
  expect(await Asset.findById(spare)).toBeNull();
  expect(await readFile(storageKey)).toBeNull();
  expect(await readFile(cleanKey!)).toBeNull();
  expect(await asset(used)).toBeTruthy();
  expect(await asset(approved)).toMatchObject({ state: "approved" });
});

test("many old files in use do not hide an unused one", async () => {
  const { _id } = await load("VG-007");
  const file = await asset((await gallery("VG-001"))[1]);
  const old = (index: number) => ({
    ...file,
    _id: new Types.ObjectId(),
    storageKey: `originals/old-${index}`,
    publicKey: null,
    state: "withdrawn" as const,
    // The unused file is the youngest, so it comes last.
    updatedAt: new Date(Date.now() - (media.KEEP_DAYS + 300 - index) * 86_400_000),
  });
  const files = Array.from({ length: 201 }, (_, index) => old(index));
  await Asset.collection.insertMany(files);
  const unused = files.pop()!;
  await Gem.collection.updateOne({ _id }, { $set: { gallery: files.map((item) => item._id) } });
  expect((await media.listCleanup()).map(({ id }) => id)).toEqual([String(unused._id)]);
});

test("a cover cannot be withdrawn while a listing starts to use it", async () => {
  const [first, second] = await gallery("VG-001");
  const { _id, revision } = await load("VG-001");
  await Promise.allSettled([
    updateGem(String(_id), revision, { cover: second }),
    withdraw(second),
  ]);
  const gem = await load("VG-001");
  expect((await asset(String(gem.cover))).state).toBe("approved");
  expect([first, second]).toContain(String(gem.cover));
});

const send = (id: string, part: number | string, body: Buffer) =>
  putPart(
    new Request(`http://localhost/?part=${part}`, { method: "PUT", body: new Uint8Array(body) }),
    { params: Promise.resolve({ id }) },
  );

test("a file arrives in parts, each accepted only in its place and size", async () => {
  // A valid picture that is longer than one part.
  const file = Buffer.concat([await picture(), Buffer.alloc(UPLOAD_PART + 1000)]);
  const id = await request(file);
  const { storageKey } = await asset(id);
  const [first, second] = [file.subarray(0, UPLOAD_PART), file.subarray(UPLOAD_PART)];
  for (const [part, body, status] of [
    [0, second, 400],
    [1, first, 413],
    [2, second, 400],
    [-1, first, 400],
    ["0.5", first, 400],
    ["", first, 400],
  ] as const) {
    expect((await send(id, part, body)).status, String(part)).toBe(status);
  }
  expect(await fileSize(storageKey)).toBeNull();

  // Any order, and a repeat changes nothing.
  expect((await send(id, 1, second)).status).toBe(204);
  expect((await send(id, 0, first)).status).toBe(204);
  expect((await send(id, 0, Buffer.alloc(UPLOAD_PART))).status).toBe(204);
  expect((await send("no-such-id", 0, first)).status).toBe(409);
  expect((await readFile(storageKey))!.equals(file)).toBe(true);
  expect((await media.finishUpload(id)).state).toBe("quarantined");
  expect((await send(id, 0, first)).status).toBe(409);
});

test("cancelling deletes the parts that arrived", async () => {
  const file = await picture();
  const id = await request(file);
  await send(id, 0, file);
  await media.cancelUpload(id);
  expect(await readFile((await asset(id)).storageKey)).toBeNull();
  expect((await send(id, 0, file)).status).toBe(409);
});

test("the administrator's file address answers plainly when there is no file", async () => {
  const visit = async (id: string) =>
    (await getFile(new Request("http://localhost/"), { params: Promise.resolve({ id }) })).status;
  expect(await visit((await gallery("VG-001"))[0])).toBe(200);
  for (const id of ["no-such-id", "f".repeat(24), "\0"]) expect(await visit(id)).toBe(404);
  access.allowed = false;
  expect(await visit((await gallery("VG-001"))[0])).toBe(401);
});

test("upload parts need the administrator", async () => {
  const file = await picture();
  const id = await request(file);
  access.allowed = false;
  expect((await send(id, 0, file)).status).toBe(401);
});

test("the photograph address gives out approved photographs only", async () => {
  const visit = (file: string) =>
    getPhoto(new Request("http://localhost/"), { params: Promise.resolve({ file }) });
  const [cover] = await gallery("VG-001");
  const { publicKey, cleanKey } = await asset(cover);
  const response = await visit(`${publicKey}.jpg`);
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe("image/jpeg");
  expect(Buffer.from(await response.arrayBuffer())).toEqual(await readFile(cleanKey!));

  const waiting = (await gallery("VG-006")).at(-1)!;
  const reportId = String((await load("VG-001")).reportAsset);
  for (const name of [
    `${cover}.jpg`,
    `${cover}-wrong.jpg`,
    `${waiting}-null.jpg`,
    `${reportId}-demo.jpg`,
    `originals/${cover}.jpg`,
    "../../.env",
    "",
  ]) {
    expect((await visit(name)).status, name).toBe(404);
  }
});
