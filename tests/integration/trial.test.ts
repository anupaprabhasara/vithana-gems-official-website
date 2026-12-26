import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, beforeEach, expect, inject, test, vi } from "vitest";
import { startOfDay, sriLankanDay } from "@/lib/time";
import { requestUpload } from "@/server/admin/media";
import { createImport } from "@/server/admin/transfers";
import { connectDatabase, disconnectDatabase } from "@/server/database";
import { models } from "@/server/indexes";
import { writeFile } from "@/server/media/storage";
import { AdminSession } from "@/server/models/admin-session";
import { Asset } from "@/server/models/asset";
import { FileChunk } from "@/server/models/file-chunk";
import { Transfer } from "@/server/models/transfer";
import { countRecords, seedSampleShop } from "../../scripts/samples";
import { clearTrial, openTrialDatabase } from "../../scripts/trial-database";
import { blobStore } from "../setup/blob";

// The trial's own code against a database of its real name, which happens to be on this
// computer. Only the address says "online", so files go to the pretended Blob store.

vi.mock("@/server/admin/access", () => ({ requireAdmin: async () => {} }));
const ONLINE = "mongodb+srv://user:s3cret@cluster.example.test/vithana_sample";
const { calls, files } = blobStore;

const connect = async (name: string) => {
  await disconnectDatabase();
  const url = new URL(inject("mongoAddress"));
  url.pathname = `/${name}`;
  vi.stubEnv("MONGODB_URI", url.href);
  await connectDatabase();
};
const everything = async () => {
  const found: Record<string, unknown[]> = {};
  for (const model of models) found[model.modelName] = await model.collection.find().sort({ _id: 1 }).toArray();
  return JSON.stringify(found);
};
const uploads = () => calls.filter(({ method }) => method === "PUT").length;

beforeAll(() => {
  const now = startOfDay(sriLankanDay(new Date())).getTime() + 15 * 3_600_000;
  vi.useFakeTimers({ toFake: ["Date"], now });
});
beforeEach(async () => {
  await connect("vithana_sample");
  await mongoose.connection.dropDatabase();
  blobStore.open(ONLINE);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
afterAll(async () => {
  await connect("vithana_sample");
  await mongoose.connection.dropDatabase();
  await disconnectDatabase();
  vi.unstubAllEnvs();
});

test("a second run uploads nothing and changes nothing, and a damaged file is put right", async () => {
  await seedSampleShop(openTrialDatabase);
  const records = await everything();
  const stored = new Map(files);
  expect(uploads()).toBe(files.size);
  // Online, no file is kept in the database.
  expect(await FileChunk.countDocuments()).toBe(0);
  expect(Object.entries(await countRecords()).filter(([, count]) => !count).map(([name]) => name).sort()).toEqual([
    "AdminSession", "FileChunk", "RateCount",
  ]);
  calls.length = 0;
  await seedSampleShop(openTrialDatabase);
  expect(await everything()).toBe(records);
  expect(calls.every(({ method }) => method === "GET")).toBe(true);

  const [first, second] = stored.keys();
  files.set(first, Buffer.from("damaged"));
  files.delete(second);
  calls.length = 0;
  await seedSampleShop(openTrialDatabase);
  expect(uploads()).toBe(2);
  expect(files).toEqual(stored);
}, 90_000);

test("clearing deletes the trial's files, and never one that it does not name", async () => {
  // What the real shop keeps in the same store.
  const others = ["originals/aaaaaaaaaaaaaaaaaaaaaaaa.jpg", "clean/aaaaaaaaaaaaaaaaaaaaaaaa.jpg", "imports/bbbbbbbbbbbbbbbbbbbbbbbb.csv", "notes.txt"];
  for (const key of others) files.set(key, Buffer.from(key));
  await seedSampleShop(openTrialDatabase);
  // Work of a tester: a file sent by the browser, its cleaned copy, and an import.
  const upload = await requestUpload({ kind: "photo", fileName: "mine.jpg", type: "image/jpeg", size: 4, gem: null, replaces: null });
  files.set(upload.grant!.pathname, Buffer.from("mine"));
  await writeFile(`clean/${upload.id}.jpg`, Buffer.from("half done"));
  await createImport(Buffer.from("gem_id,name\nTRY-1,Demo Try\n"), "mine.csv");
  await AdminSession.create({ _id: "x", credentials: "x", totpStep: 1, expiresAt: new Date(Date.now() + 60_000) });

  const { deleted, left } = await clearTrial();
  expect(left).toEqual([]);
  expect(deleted).toBeGreaterThan(200);
  expect([...files.keys()].sort()).toEqual([...others].sort());
  expect(new Set(Object.values(await countRecords()))).toEqual(new Set([0]));
  // Nobody may even look through the shared store.
  expect(calls.some(({ url }) => url.searchParams.has("prefix") || url.searchParams.has("limit"))).toBe(false);
  // And again, with nothing there.
  expect(await clearTrial()).toEqual({ deleted: 0, left: [] });
}, 90_000);

test("a file that cannot be deleted is named, and the records stay for another try", async () => {
  await seedSampleShop(openTrialDatabase);
  const [stuck] = files.keys();
  const working = globalThis.fetch;
  vi.stubGlobal("fetch", async (input: string, init: RequestInit) =>
    init?.method === "POST" && String(init.body).includes(stuck)
      ? Response.json({ error: { code: "forbidden" } }, { status: 403 })
      : working(input, init),
  );
  const before = await countRecords();
  expect((await clearTrial()).left).toEqual([stuck]);
  expect(await countRecords()).toEqual(before);
  vi.stubGlobal("fetch", working);
  expect(await clearTrial()).toEqual({ deleted: 1, left: [] });
  expect(files.size).toBe(0);
}, 90_000);

test("a record with a strange file name deletes nothing outside the site's own folders", async () => {
  await seedSampleShop(openTrialDatabase);
  files.set("backup/everything.zip", Buffer.from("not ours"));
  await Transfer.collection.updateOne({ storageKey: { $ne: null } }, { $set: { storageKey: "backup/everything.zip" } });
  expect((await clearTrial()).left).toEqual(["backup/everything.zip"]);
  expect(files.has("backup/everything.zip")).toBe(true);
  expect(await Asset.countDocuments()).toBeGreaterThan(0);
}, 90_000);

test("the open connection must lead to the trial too, whatever the address says", async () => {
  await connect("vithana_test_other");
  await Asset.collection.insertOne({ storageKey: "originals/aaaaaaaaaaaaaaaaaaaaaaaa.jpg" } as never);
  vi.stubEnv("MONGODB_URI", ONLINE);
  await expect(seedSampleShop(openTrialDatabase)).rejects.toThrow("open connection does not lead to");
  await expect(clearTrial()).rejects.toThrow("open connection does not lead to");
  expect(await mongoose.connection.db!.collection("gems").countDocuments()).toBe(0);
  expect(await Asset.collection.countDocuments()).toBe(1);
  expect(calls).toEqual([]);
  await mongoose.connection.dropDatabase();
});

test("without the trial's own command the sample shop stays on this computer", async () => {
  // The right name online is not enough for `pnpm db:seed`.
  await expect(seedSampleShop()).rejects.toThrow(/^Refused: demo data and resets/);
  for (const name of ["", "/vithana", "/vithana_live", "/vithana_preview"]) {
    vi.stubEnv("MONGODB_URI", `mongodb+srv://user:s3cret@cluster.example.test${name}`);
    await expect(seedSampleShop(openTrialDatabase), name).rejects.toThrow(/^Refused/);
    await expect(clearTrial(), name).rejects.toThrow(/^Refused/);
  }
  expect(calls).toEqual([]);
});
