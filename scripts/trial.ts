import { spawn } from "node:child_process";
import { disconnectDatabase } from "@/server/database";
import { countRecords, seedSampleShop } from "./samples";
import {
  clearTrial,
  createTrialSettings,
  openTrialDatabase,
  TRIAL_DATABASE,
  TRIAL_FILE,
  TrialError,
  applyTrialSettings,
} from "./trial-database";

// pnpm db:trial setup | seed | clear, and pnpm trial. See docs/vithana/TRIAL.md.
// No value of a setting and no address of a server is ever printed.

const PORT = "3104";

async function seed() {
  applyTrialSettings();
  const { stones, kept } = await seedSampleShop(openTrialDatabase);
  console.log(`The sample shop with ${stones} stones is in ${TRIAL_DATABASE}.`);
  if (kept.length) console.log(`Left as they are, because they are your own: ${kept.join(", ")}`);
  console.table(await countRecords());
}

async function clear() {
  applyTrialSettings();
  const { deleted, left } = await clearTrial();
  console.log(`Files deleted from Vercel Blob: ${deleted}.`);
  if (left.length) {
    console.log(`Files that could not be deleted: ${left.length}\n  ${left.join("\n  ")}`);
    throw new TrialError(
      `${TRIAL_DATABASE} was NOT emptied, because it alone knows the names of these files. Run the command again.`,
    );
  }
  console.log(`${TRIAL_DATABASE} is empty now.`);
  console.table(await countRecords());
}

/** Values in the environment win over every .env file that Next.js reads. */
async function start() {
  applyTrialSettings();
  const next = (...command: string[]) => {
    const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", ...command], { stdio: "inherit" });
    const stop = () => app.kill();
    process.on("SIGTERM", stop);
    process.on("SIGINT", stop);
    return new Promise<number>((resolve) =>
      app.once("exit", (code) => {
        process.off("SIGTERM", stop);
        process.off("SIGINT", stop);
        resolve(code ?? 1);
      }),
    );
  };
  process.exitCode = await next("build");
  if (process.exitCode) return;
  console.log(`\nThe trial uses ${TRIAL_DATABASE}. Open http://localhost:${PORT} and stop it with Ctrl+C.\n`);
  await next("start", "-H", "localhost", "-p", PORT);
}

const commands: Record<string, () => Promise<void> | void> = {
  setup() {
    createTrialSettings();
    console.log(`${TRIAL_FILE} is ready: a copy of .env.local with the database ${TRIAL_DATABASE}. Git ignores it.`);
  },
  seed,
  clear,
  start,
};

/** The messages of the driver may name the server, so only their kind is told. */
function explain(error: unknown): string {
  if (!(error instanceof Error)) return "The command failed.";
  const { name, message, code } = error as Error & { code?: unknown };
  if (error instanceof TrialError || name === "InventoryError") return message;
  if ([13, 18, 8000].includes(code as number)) {
    return (
      `The database user may not use ${TRIAL_DATABASE}, or its password is wrong. In Atlas open "Database Access", ` +
      `choose Edit beside the user, add the specific privilege readWrite on the database ${TRIAL_DATABASE}, save, wait a minute and try again.`
    );
  }
  if (/^Mongo/.test(name) || typeof code === "string") {
    return `The database could not be used (${name}). Look at the password, and in Atlas at "Network Access".`;
  }
  if (/^Blob/.test(error.constructor.name)) {
    return `Vercel Blob refused (${error.constructor.name}). Look at the key, and at the store's limits in Vercel.`;
  }
  return name === "Error" ? message : `The command failed (${name}).`;
}

async function main() {
  const [name = "", ...rest] = process.argv.slice(2);
  if (!Object.hasOwn(commands, name) || rest.length) {
    throw new TrialError("Use: pnpm db:trial setup | seed | clear, or pnpm trial");
  }
  await commands[name]();
}

main()
  .catch((error: unknown) => {
    console.error(explain(error));
    process.exitCode = 1;
  })
  .finally(disconnectDatabase);
