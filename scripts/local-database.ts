import path from "node:path";
import type { MongoMemoryReplSet } from "mongodb-memory-server-core";

/** Same major version as the Atlas default. */
export const MONGODB_VERSION = "8.0.16";
const PORT = 27117;
const REPLICA_SET = "vithana";

const localUri = (name: string) =>
  `mongodb://127.0.0.1:${PORT}/${name}?replicaSet=${REPLICA_SET}`;
export const LOCAL_URI = localUri("vithana_dev");
/** Where a backup is tried out, beside the ordinary local data. */
export const REHEARSAL_URI = localUri("vithana_dev_restore");

/**
 * Throws unless the address is a development or test database on this
 * computer. Every command that writes demo data or deletes anything calls this.
 */
export function assertDisposableDatabase(uri: string | undefined): void {
  const url = uri && URL.canParse(uri) ? new URL(uri) : null;
  const safe =
    url?.protocol === "mongodb:" &&
    ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) &&
    /^\/vithana_(dev|test)(_[a-z0-9]+)?$/.test(url.pathname) &&
    process.env.NODE_ENV !== "production";
  if (!safe) {
    throw new Error(
      "Refused: demo data and resets are only allowed on a local vithana_dev or vithana_test database.",
    );
  }
}

/** A real one-member replica set, which transactions require. */
export async function startReplicaSet(
  persistent: boolean,
): Promise<MongoMemoryReplSet> {
  const { MongoMemoryReplSet } = await import("mongodb-memory-server-core");
  const { mkdir } = await import("node:fs/promises");
  const dbPath = path.resolve(import.meta.dirname, "../.local/mongodb");
  if (persistent) await mkdir(dbPath, { recursive: true });
  return MongoMemoryReplSet.create({
    binary: { version: MONGODB_VERSION },
    instanceOpts: persistent ? [{ port: PORT, dbPath }] : [],
    replSet: {
      name: REPLICA_SET,
      count: 1,
      ip: "127.0.0.1",
      storageEngine: "wiredTiger",
    },
  });
}
