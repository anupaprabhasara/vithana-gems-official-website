import "server-only";
import type { FileType, UploadGrant } from "@/lib/media";
import { blobTokens, localMediaAllowed } from "../env";

export type UploadTarget = {
  /** The pending record this upload belongs to. */
  id: string;
  key: string;
  contentType: FileType;
  size: number;
  expiresAt: Date;
};

/**
 * Two separate places. The private one holds originals, cleaned copies and
 * reports. The public one holds only photographs the owner has approved.
 */
export type MediaStorage = {
  grantUpload(target: UploadTarget): Promise<UploadGrant>;
  /** Size of a private file, or null when it does not exist. */
  size(key: string): Promise<number | null>;
  /** Check `size` first: the whole file is read into memory. */
  read(key: string): Promise<Buffer | null>;
  write(key: string, body: Buffer, contentType: string): Promise<void>;
  remove(key: string): Promise<void>;
  /** Returns the public address. Never replaces an existing file. */
  publish(key: string, body: Buffer, contentType: string): Promise<string>;
  unpublish(key: string): Promise<void>;
};

export class StorageUnavailableError extends Error {
  constructor() {
    super("File storage is not set up. See docs/vithana/MEDIA.md.");
    this.name = "StorageUnavailableError";
  }
}

export async function mediaStorage(): Promise<MediaStorage> {
  const tokens = blobTokens();
  if (tokens) return (await import("./blob-storage")).blobStorage(tokens);
  // The first test lets the build drop the local version from production.
  if (process.env.NODE_ENV !== "production" && localMediaAllowed()) {
    return (await import("./local-storage")).localStorage;
  }
  throw new StorageUnavailableError();
}

export const mediaAvailable = () => blobTokens() !== null || localMediaAllowed();
