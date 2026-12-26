import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import mongoose from "mongoose";
import { beforeEach, expect, test } from "vitest";
import { connectDatabase, disconnectDatabase } from "@/server/database";
import { requestQuotation } from "@/server/enquiries";
import { createIndexes } from "@/server/indexes";
import { Asset } from "@/server/models/asset";
import { Category } from "@/server/models/category";
import { Gem } from "@/server/models/gem";
import { StoreSettingsModel } from "@/server/models/store-settings";
import { defaultStoreSettings } from "@/lib/settings";
import { writeBackup } from "../../scripts/backup";
import { checkServices, type Finding } from "../../scripts/config-rules";
import { resetDatabase, seedDemoData } from "../../scripts/fixtures";
import { MONGODB_VERSION } from "../../scripts/local-database";
import { seedSampleShop } from "../../scripts/samples";
import { setUpTestDatabase } from "../setup/database";
import { quotationInput } from "../setup/enquiry";

setUpTestDatabase();
beforeEach(resetDatabase);

const texts = (found: Finding[], level: Finding["level"]) =>
  found.filter((finding) => finding.level === level).map(({ text }) => text).join("\n");
/** Every record and index, to show that a check leaves no trace. */
async function everything() {
  const { db } = mongoose.connection;
  const names = (await db!.listCollections().toArray()).map(({ name }) => name).sort();
  return Promise.all(
    names.map(async (name) => [
      name,
      await db!.collection(name).find().sort({ _id: 1 }).toArray(),
      await db!.collection(name).indexes(),
    ]),
  );
}

test("an empty database lacks its indexes, and the check does not create them", async () => {
  await connectDatabase();
  expect(texts(await checkServices("live"), "blocker")).toContain("Indexes are missing in: categories, gems");
  expect(await everything()).toEqual([]);
  await createIndexes();
  const found = await checkServices("live");
  expect(texts(found, "ready")).toContain("Every index is in place.");
  expect(texts(found, "ready")).toContain("No demo records");
  expect(texts(found, "owner")).toContain("No stone is published.");
});

test("demo records stop a hosted site, and nothing is changed by looking", async () => {
  await seedDemoData();
  await requestQuotation(quotationInput(), "sender");
  const before = await everything();
  const found = await checkServices("live");
  expect(texts(found, "blocker")).toMatch(/Demo records are in this database: [1-9]\d* stones, 2 categories/);
  expect(texts(found, "note")).toContain("Saved requests: 1.");
  expect(texts(await checkServices("local"), "blocker")).toBe("");
  expect(await everything()).toEqual(before);
  // Nothing about the visitor is quoted.
  expect(JSON.stringify(found)).not.toContain(quotationInput().email);
});

test("samples stop a hosted site even when their stones are gone", async () => {
  await seedSampleShop();
  await Promise.all([Gem.deleteMany(), Category.deleteMany(), Asset.deleteMany()]);
  expect(texts(await checkServices("live"), "blocker")).toMatch(
    /0 stones, 0 categories, 0 files, [1-9]\d* other records/,
  );
});

test("a default choice is not taken for the owner's decision", async () => {
  await connectDatabase();
  expect(texts(await checkServices("live"), "owner").match(/Not confirmed in Settings/g)).toHaveLength(5);
  await StoreSettingsModel.create({
    _id: "store", ...defaultStoreSettings, confirmedAt: { defaultCurrency: new Date() },
  });
  const open = texts(await checkServices("live"), "owner");
  expect(open.match(/Not confirmed in Settings/g)).toHaveLength(4);
  expect(open).not.toContain("First currency shown");
});

test("a user who may only read and write one database is enough for everything", async () => {
  const own = process.env.MONGODB_URI;
  await disconnectDatabase();
  const server = await MongoMemoryReplSet.create({
    binary: { version: MONGODB_VERSION },
    replSet: { count: 1, ip: "127.0.0.1", storageEngine: "wiredTiger", auth: { enable: true, customRootName: "root", customRootPwd: "root" } },
  });
  const folder = await mkdtemp(path.join(os.tmpdir(), "vithana-rights-"));
  const address = (user: string) => {
    const url = new URL(server.getUri());
    [url.username, url.password, url.pathname] = [user, user, "/vithana_test"];
    url.searchParams.set("authSource", "admin");
    return url.href;
  };
  try {
    const admin = await mongoose.createConnection(address("root")).asPromise();
    const users = admin.useDb("admin").db!;
    await users.command({ createUser: "site", pwd: "site", roles: [{ role: "readWrite", db: "vithana_test" }] });
    await users.command({ createUser: "reader", pwd: "reader", roles: [{ role: "read", db: "vithana_test" }] });
    await admin.close();

    process.env.MONGODB_URI = address("site");
    await seedDemoData();
    expect(await requestQuotation(quotationInput(), "sender")).toMatchObject({ ok: true });
    const found = await checkServices("live");
    expect(texts(found, "ready")).toContain("may only read and write this one database");
    await expect(mongoose.connection.useDb("vithana_other").db!.collection("x").findOne()).rejects.toThrow(/not authorized/);
    await disconnectDatabase();

    // A backup only needs to read.
    process.env.MONGODB_URI = address("reader");
    expect((await writeBackup(path.join(folder, "copy"))).missing).toEqual([]);
    await disconnectDatabase();

    process.env.MONGODB_URI = address("root");
    expect(texts(await checkServices("live"), "blocker")).toContain("may do more than read and write");
  } finally {
    await disconnectDatabase();
    process.env.MONGODB_URI = own;
    await server.stop();
    await rm(folder, { recursive: true, force: true });
  }
}, 60_000);
