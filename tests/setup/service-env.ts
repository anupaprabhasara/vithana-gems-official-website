import { readFileSync } from "node:fs";
import path from "node:path";

/** The Blob library falls back to these by itself. The site never sets them. */
const libraryNames = ["BLOB_READ_WRITE_TOKEN", "BLOB_STORE_ID", "VERCEL_OIDC_TOKEN"];

/** Every variable in .env.example and the names above. Tests blank them all. */
export function serviceEnvNames(): string[] {
  const file = path.resolve(import.meta.dirname, "../../.env.example");
  const listed = readFileSync(file, "utf8").matchAll(/^([A-Z][A-Z0-9_]*)=/gm);
  return [...Array.from(listed, (match) => match[1]), ...libraryNames];
}
