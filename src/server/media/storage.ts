import "server-only";
import type { UploadGrant } from "@/lib/media";
import { blobToken, usesLocalDatabase } from "../env";
import { refuse } from "../operations";
import { blobFiles } from "./blob-files";
import { databaseFiles } from "./database-files";

// Files live in one private Vercel Blob store. With a database on this
// computer they live in that database instead, so development and tests need
// no account and shared records never point to local files.
//
// Nothing here decides who may see a file: visitors go through `photos.ts` and
// `reports.ts`, the administrator through `admin/media.ts`.

export type UploadTarget = {
  key: string;
  contentType: string;
  size: number;
  expiresAt: Date;
};

export type FileStore = {
  /** Permission to send exactly this file, or null when the site receives it. */
  grantUpload(target: UploadTarget): Promise<UploadGrant | null>;
  write(key: string, body: Buffer, contentType: string): Promise<void>;
  /** Size of what has arrived, or null when there is nothing. */
  size(key: string): Promise<number | null>;
  /** Check `size` first: the whole file is read into memory. */
  read(key: string): Promise<Buffer | null>;
  remove(key: string): Promise<void>;
};

function store(): FileStore {
  if (usesLocalDatabase()) return databaseFiles;
  const token = blobToken();
  if (!token) {
    throw refuse("invalid", "file", "File storage is not set up. See docs/vithana/MEDIA.md.");
  }
  return blobFiles(token);
}

export const grantUpload = async (target: UploadTarget) => store().grantUpload(target);
export const writeFile = async (key: string, body: Buffer, contentType = "image/jpeg") =>
  store().write(key, body, contentType);
export const fileSize = async (key: string) => store().size(key);
export const readFile = async (key: string) => store().read(key);
export const removeFile = async (key: string) => store().remove(key);
