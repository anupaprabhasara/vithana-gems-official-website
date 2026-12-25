import { appendFile, mkdtemp, readdir, rm, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import mongoose from "mongoose";
import { afterAll, beforeAll, expect, test } from "vitest";
import { requestQuotation } from "@/server/enquiries";
import { connectDatabase, disconnectDatabase } from "@/server/database";
import { findPublicGem } from "@/server/gems";
import { AdminSession } from "@/server/models/admin-session";
import { Asset } from "@/server/models/asset";
import { readPublicPhoto } from "@/server/photos";
import { restoreBackup, writeBackup } from "../../scripts/backup";
import { resetDatabase, seedDemoData } from "../../scripts/fixtures";
import { setUpTestDatabase, testDatabaseUri } from "../setup/database";
import { quotationInput } from "../setup/enquiry";

setUpTestDatabase();
let root = "";
beforeAll(async () => {
  root = await mkdtemp(path.join(os.tmpdir(), "vithana-backup-"));
});
afterAll(() => rm(root, { recursive: true, force: true }));

/** Every record as it is stored, with its exact types. */
async function everything() {
  await connectDatabase();
  const { db } = mongoose.connection;
  const names = (await db!.listCollections().toArray()).map(({ name }) => name).sort();
  const { EJSON } = mongoose.mongo.BSON;
  const found: Record<string, string[]> = {};
  for (const name of names) {
    const records = await db!.collection(name).find().sort({ _id: 1 }).toArray();
    if (records.length) {
      found[name] = records.map((record) => EJSON.stringify(record, { relaxed: false }));
    }
  }
  return found;
}

test("a backup restores every record and photograph into an empty database", async () => {
  await seedDemoData();
  const answer = await requestQuotation(quotationInput(), "sender");
  expect(answer.ok).toBe(true);
  await AdminSession.create({
    _id: "secret-session", credentials: "x", totpStep: 1, expiresAt: new Date(Date.now() + 60_000),
  });
  const before = await everything();
  const folder = path.join(root, "one");
  const manifest = await writeBackup(folder);
  expect(manifest.files.length).toBeGreaterThan(5);
  expect(manifest.missing).toEqual([]);
  // Only the owner of the computer account may read it, and sessions stay out.
  expect((await stat(folder)).mode & 0o077).toBe(0);
  expect((await stat(path.join(folder, "enquiries.jsonl"))).mode & 0o077).toBe(0);
  expect((await readdir(folder)).join()).not.toMatch(/session|rate|chunk/i);
  // Reading changed nothing, and a backup never replaces another.
  expect(await everything()).toEqual(before);
  await expect(writeBackup(folder)).rejects.toThrow(/EEXIST/);
  // It never mixes with records that are already there.
  await expect(restoreBackup(folder)).rejects.toThrow("already holds records");
  expect(await everything()).toEqual(before);

  const source = process.env.MONGODB_URI;
  await disconnectDatabase();
  process.env.MONGODB_URI = testDatabaseUri();
  try {
    await restoreBackup(folder);
    const after = await everything();
    const { adminsessions, ratecounts, ...kept } = before;
    expect(adminsessions).toHaveLength(1);
    expect(ratecounts.length).toBeGreaterThan(0);
    expect(after).toEqual(kept);
    // The restored shop works: a listing, its photograph and one request each.
    expect(await findPublicGem("demo-blue-sapphire")).toMatchObject({ kind: "gem" });
    const photo = (await Asset.findOne({ kind: "photo", state: "approved" }).lean())!;
    expect((await readPublicPhoto(`${photo.publicKey}.jpg`))?.length).toBeGreaterThan(1000);
    const input = quotationInput();
    expect(await requestQuotation(input, "sender")).toMatchObject({ ok: true });
    expect(await requestQuotation(input, "sender")).toMatchObject({ ok: true });
    await resetDatabase();
  } finally {
    await disconnectDatabase();
    process.env.MONGODB_URI = source;
  }
});

test("a damaged backup is refused before anything is written", async () => {
  const folder = path.join(root, "two");
  await writeBackup(folder);
  await appendFile(path.join(folder, "gems.jsonl"), " ");
  const source = process.env.MONGODB_URI;
  await disconnectDatabase();
  process.env.MONGODB_URI = testDatabaseUri();
  try {
    await expect(restoreBackup(folder)).rejects.toThrow("Damaged or changed: gems.jsonl");
    expect(await everything()).toEqual({});
  } finally {
    await disconnectDatabase();
    process.env.MONGODB_URI = source;
  }
});
