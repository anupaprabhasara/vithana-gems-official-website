import path from "node:path";
import mongoose from "mongoose";
import { disconnectDatabase } from "@/server/database";
import { createIndexes } from "@/server/indexes";
import { restoreBackup, writeBackup } from "./backup";
import { resetDatabase } from "./fixtures";
import { LOCAL_URI, REHEARSAL_URI, startReplicaSet } from "./local-database";
import { countRecords, seedSampleShop } from "./samples";

const [command, ...options] = process.argv.slice(2);
const fromEnv = options.includes("--from-env");
const folder = options.find((option) => !option.startsWith("--"));

/** Without --from-env no command can pick up Atlas. */
function selectLocalDatabase() {
  process.env.MONGODB_URI = LOCAL_URI;
}

function report({ records, files, missing }: Awaited<ReturnType<typeof writeBackup>>) {
  const total = records.reduce((sum, { count }) => sum + count, 0);
  console.log(`${total} records in ${records.length} collections, ${files.length} files.`);
  if (missing.length) console.log(`Not in the file store: ${missing.join(", ")}`);
}

async function main() {
  switch (command) {
    case "start": {
      const server = await startReplicaSet(true);
      console.log(`Local database ready:\n  ${LOCAL_URI}\nPress Ctrl+C to stop.`);
      const stop = () =>
        void server
          .stop({ doCleanup: false })
          .finally(() => process.exit());
      process.once("SIGINT", stop);
      process.once("SIGTERM", stop);
      return;
    }
    case "indexes": {
      if (!fromEnv) selectLocalDatabase();
      const unexpected = await createIndexes();
      const { host, name } = mongoose.connection;
      console.log(`Indexes are in place on ${host}/${name}.`);
      if (unexpected.length) {
        console.log(`Not defined in code, left untouched: ${unexpected.join(", ")}`);
      }
      return disconnectDatabase();
    }
    case "backup": {
      if (!fromEnv) selectLocalDatabase();
      const target = path.resolve(
        folder ?? `.local/backups/${new Date().toISOString().replace(/[:.]/g, "-")}`,
      );
      report(await writeBackup(target));
      console.log(`Saved in ${target}\nIt holds personal details. Move it to encrypted storage.`);
      return disconnectDatabase();
    }
    case "restore": {
      if (!folder) throw new Error("Name the folder of the backup.");
      if (!fromEnv) {
        // A rehearsal, in a database of its own that is emptied first.
        process.env.MONGODB_URI = REHEARSAL_URI;
        await resetDatabase();
      }
      report(await restoreBackup(path.resolve(folder)));
      const { host, name } = mongoose.connection;
      console.log(`Restored into ${host}/${name}.`);
      return disconnectDatabase();
    }
    case "seed": {
      selectLocalDatabase();
      const { stones, kept } = await seedSampleShop();
      console.log(`Restored the sample shop with ${stones} stones.`);
      if (kept.length) console.log(`Left as they are, because they are your own: ${kept.join(", ")}`);
      console.table(await countRecords());
      return disconnectDatabase();
    }
    case "reset":
      selectLocalDatabase();
      if (options.includes("--rehearsal")) process.env.MONGODB_URI = REHEARSAL_URI;
      await resetDatabase();
      console.log("Local database emptied.");
      return disconnectDatabase();
    default:
      throw new Error("Use one of: start, indexes, seed, reset, backup, restore");
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(
    message.includes("ECONNREFUSED")
      ? "The local database is not running. Start it with: pnpm db:start"
      : message,
  );
  process.exit(1);
});
