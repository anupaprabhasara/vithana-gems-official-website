import { existsSync } from "node:fs";
import { disconnectDatabase } from "@/server/database";
import {
  checkServices,
  checkSettings,
  compareSettings,
  readSettings,
  stages,
  applySettings,
  type Finding,
  type Stage,
} from "./config-rules";

// pnpm config:check [local | preview | live] [--connect]
// Says which settings are present and usable. No value is ever printed.

const files: Record<Stage, string> = {
  local: ".env.local",
  preview: ".env.preview.private",
  live: ".env.live.private",
};
const lists: [Finding["level"], string][] = [
  ["ready", "Ready"],
  ["blocker", "Must be corrected"],
  ["owner", "Waiting for the owner"],
  ["note", "Good to know"],
];

async function main() {
  const connect = process.argv.includes("--connect");
  const [wanted = "local", ...rest] = process.argv.slice(2).filter((word) => word !== "--connect");
  const stage = stages.find((name) => name === wanted);
  if (!stage || rest.length) {
    throw new Error("Use: pnpm config:check [local | preview | live] [--connect]");
  }
  const file = files[stage];
  if (!existsSync(file)) throw new Error(`${file} does not exist. See docs/vithana/LAUNCH.md.`);
  const settings = readSettings(file);
  applySettings(settings);

  const found = await checkSettings(stage);
  if (stage !== "local") {
    for (const other of stages) {
      if (other === stage || !existsSync(files[other])) continue;
      found.push(...compareSettings(settings, readSettings(files[other]), files[other]));
    }
  }
  if (connect && !found.some(({ level }) => level === "blocker")) {
    try {
      found.push(...(await checkServices(stage)));
    } catch (error) {
      // The message of the driver may name the server, so only its kind is told.
      const kind = error instanceof Error ? error.name : "unknown";
      found.push({ level: "blocker", text: `The database could not be checked (${kind}). Look at the password and the network access list.` });
    } finally {
      await disconnectDatabase();
    }
  } else if (connect) {
    found.push({ level: "note", text: "No connection was tried, because the settings must be corrected first." });
  }

  console.log(`Settings for ${stage}, from ${file}. Values are never shown.`);
  for (const [level, title] of lists) {
    const texts = found.filter((finding) => finding.level === level).map(({ text }) => `  - ${text}`);
    if (texts.length) console.log(`\n${title}\n${texts.join("\n")}`);
  }
  if (found.some(({ level }) => level === "blocker")) process.exitCode = 1;
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "The check failed.");
  process.exitCode = 1;
});
