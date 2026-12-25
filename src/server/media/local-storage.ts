import "server-only";
import { mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { localMediaAllowed } from "../env";
import type { MediaStorage } from "./storage";

// Development only: `storage.ts` never loads this file in production.

/** Under .local, which Git and Vercel both ignore. */
const root = () =>
  path.resolve(
    /* turbopackIgnore: true */ process.env.LOCAL_MEDIA_DIR || ".local/media",
  );

const KEY = /^[a-z]+\/[a-zA-Z0-9-]+\.(jpg|png|webp|pdf)$/;

function locate(store: "private" | "public", key: string) {
  if (!localMediaAllowed()) throw new Error("Local media is not available here.");
  if (!KEY.test(key)) throw new Error("Unexpected file name.");
  return path.join(/* turbopackIgnore: true */ root(), store, key);
}

const missing = (error: unknown) => {
  if ((error as { code?: string }).code === "ENOENT") return null;
  throw error;
};

async function save(file: string, body: Buffer) {
  await mkdir(path.dirname(file), { recursive: true });
  // An interrupted write must not leave half a file under the real name.
  const temporary = `${file}.${crypto.randomUUID()}.part`;
  await writeFile(temporary, body);
  await rename(temporary, file);
}

export const readLocalPublic = async (key: string) =>
  readFile(locate("public", key)).catch(missing);

export const localStorage: MediaStorage = {
  grantUpload: async ({ id }) => ({
    via: "local",
    url: `/api/admin/media/${id}/local-upload`,
  }),
  size: async (key) =>
    (await stat(locate("private", key)).catch(missing))?.size ?? null,
  read: (key) => readFile(locate("private", key)).catch(missing),
  write: (key, body) => save(locate("private", key), body),
  remove: (key) => rm(locate("private", key), { force: true }),
  async publish(key, body) {
    await save(locate("public", key), body);
    return `/dev/media/${key}`;
  },
  unpublish: (key) => rm(locate("public", key), { force: true }),
};

/** Deletes every local file. Used with a reset of the local database. */
export async function clearLocalMedia() {
  if (!localMediaAllowed()) throw new Error("Local media is not available here.");
  for (const store of ["private", "public"]) {
    await rm(path.join(root(), store), { recursive: true, force: true });
  }
}
