import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import { connectDatabase } from "@/server/database";
import { createIndexes, models } from "@/server/indexes";
import * as files from "@/server/media/storage";
import { AdminSession } from "@/server/models/admin-session";
import { Asset } from "@/server/models/asset";
import { FileChunk } from "@/server/models/file-chunk";
import { RateCount } from "@/server/models/rate-count";
import { Transfer } from "@/server/models/transfer";

// A copy of every record and every stored file in one folder, and the way back
// into an empty database. A backup holds personal details: keep it encrypted.

const { EJSON } = mongoose.mongo.BSON;

// Sessions and limits are worthless after a restore. Files are copied one by one.
const saved = models.filter(
  (model) => ![AdminSession, RateCount, FileChunk].includes(model as never),
);

type StoredFile = { key: string; type: string; sha256: string };
type Manifest = {
  createdAt: string;
  records: { collection: string; count: number; sha256: string }[];
  files: StoredFile[];
  /** Named by a record but not in the store, such as an unfinished upload. */
  missing: string[];
};

const sha256 = (data: Buffer | string) => createHash("sha256").update(data).digest("hex");
const PRIVATE = { mode: 0o600, flag: "wx" } as const;

/** Keys become paths, so nothing but the site's own pattern is accepted. */
function filePath(folder: string, key: string): string {
  if (!/^(originals|clean|imports)\/[a-f0-9]{24}\.[a-z]{3,4}$/.test(key)) {
    throw new Error("The backup names a file in an unexpected place.");
  }
  return path.join(folder, "files", key);
}

/** Only reads from the database and the file store. The folder must be new. */
export async function writeBackup(folder: string): Promise<Manifest> {
  await connectDatabase();
  await mkdir(path.dirname(folder), { recursive: true, mode: 0o700 });
  await mkdir(folder, { mode: 0o700 });
  const manifest: Manifest = {
    createdAt: new Date().toISOString(),
    records: [],
    files: [],
    missing: [],
  };
  // One moment for all collections, although visitors go on writing.
  const session = await mongoose.connection.startSession({ snapshot: true });
  const keys = new Map<string, string>();
  try {
    for (const { collection } of saved) {
      const records = await collection.find({}, { session }).toArray();
      const text = records.map((record) => EJSON.stringify(record, { relaxed: false })).join("\n");
      const name = collection.collectionName;
      await writeFile(path.join(folder, `${name}.jsonl`), text, PRIVATE);
      manifest.records.push({ collection: name, count: records.length, sha256: sha256(text) });
      for (const { storageKey, cleanKey, contentType, format } of records) {
        if (name === Asset.collection.collectionName) {
          keys.set(storageKey, contentType);
          if (cleanKey) keys.set(cleanKey, "image/jpeg");
        } else if (name === Transfer.collection.collectionName && storageKey) {
          keys.set(storageKey, format === "csv" ? "text/csv" : "application/octet-stream");
        }
      }
    }
  } finally {
    await session.endSession();
  }
  for (const [key, type] of keys) {
    const target = filePath(folder, key);
    const body = await files.readFile(key);
    if (!body) {
      manifest.missing.push(key);
      continue;
    }
    await mkdir(path.dirname(target), { recursive: true, mode: 0o700 });
    await writeFile(target, body, PRIVATE);
    manifest.files.push({ key, type, sha256: sha256(body) });
  }
  // Written last, so a backup that was interrupted cannot be restored.
  await writeFile(path.join(folder, "manifest.json"), JSON.stringify(manifest, null, 2), PRIVATE);
  return manifest;
}

/** Puts a backup into the current database, which must hold no records yet. */
export async function restoreBackup(folder: string): Promise<Manifest> {
  const manifest: Manifest = JSON.parse(await readFile(path.join(folder, "manifest.json"), "utf8"));
  const read = async (file: string, expected: string) => {
    const body = await readFile(file);
    if (sha256(body) !== expected) throw new Error(`Damaged or changed: ${path.basename(file)}`);
    return body;
  };
  // Everything is read and checked before anything is written.
  const collections = [];
  for (const { collection } of saved) {
    const entry = manifest.records.find((item) => item.collection === collection.collectionName);
    // A backup from before a collection existed.
    if (!entry) continue;
    const text = (await read(path.join(folder, `${entry.collection}.jsonl`), entry.sha256)).toString();
    const records = text ? text.split("\n").map((row) => EJSON.parse(row, { relaxed: false })) : [];
    if (records.length !== entry.count) throw new Error(`Incomplete: ${entry.collection}`);
    collections.push({ collection, records });
  }
  for (const { key, sha256: expected } of manifest.files) await read(filePath(folder, key), expected);

  await connectDatabase();
  for (const { collection } of saved) {
    if (await collection.findOne({})) {
      throw new Error("Refused: this database already holds records. Restore into an empty one.");
    }
  }
  await createIndexes();
  for (const { key, type, sha256: expected } of manifest.files) {
    await files.writeFile(key, await read(filePath(folder, key), expected), type);
  }
  for (const { collection, records } of collections) {
    if (records.length) await collection.insertMany(records);
  }
  return manifest;
}
