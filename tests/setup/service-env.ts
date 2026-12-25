import { readFileSync } from "node:fs";
import path from "node:path";

/** Names of every variable in .env.example, all of which tests must blank. */
export function serviceEnvNames(): string[] {
  const file = path.resolve(import.meta.dirname, "../../.env.example");
  return [...readFileSync(file, "utf8").matchAll(/^([A-Z][A-Z0-9_]*)=/gm)].map(
    (match) => match[1],
  );
}
