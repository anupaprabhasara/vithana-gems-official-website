import mongoose from "mongoose";
import { disconnectDatabase } from "@/server/database";
import { createIndexes } from "@/server/indexes";
import { resetDatabase, seedDemoCatalogue } from "./fixtures";
import { LOCAL_URI, startReplicaSet } from "./local-database";

const [command, option] = process.argv.slice(2);

/** These commands never read .env files, so they cannot pick up Atlas. */
function selectLocalDatabase() {
  process.env.MONGODB_URI = LOCAL_URI;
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
      if (option !== "--from-env") selectLocalDatabase();
      const unexpected = await createIndexes();
      const { host, name } = mongoose.connection;
      console.log(`Indexes are in place on ${host}/${name}.`);
      if (unexpected.length) {
        console.log(`Not defined in code, left untouched: ${unexpected.join(", ")}`);
      }
      return disconnectDatabase();
    }
    case "seed":
      selectLocalDatabase();
      console.log(`Restored ${await seedDemoCatalogue()} demo gems.`);
      return disconnectDatabase();
    case "reset":
      selectLocalDatabase();
      await resetDatabase();
      console.log("Local database emptied.");
      return disconnectDatabase();
    default:
      throw new Error("Use one of: start, indexes, seed, reset");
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
