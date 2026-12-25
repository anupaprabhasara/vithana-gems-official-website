import "server-only";
import { UPLOAD_PART } from "@/lib/media";
import { connectDatabase } from "../database";
import { FileChunk } from "../models/file-chunk";
import type { FileStore } from "./storage";

// Files in the database on this computer, in pieces. See `storage.ts`.

/** Stores one piece. A repeat changes nothing, and no piece is ever replaced. */
export async function writePart(key: string, n: number, data: Uint8Array): Promise<void> {
  await connectDatabase();
  await FileChunk.updateOne(
    { _id: `${key}:${n}` },
    { $setOnInsert: { file: key, n, data: Buffer.from(data) } },
    { upsert: true },
  );
}

export const databaseFiles: FileStore = {
  // The browser sends the parts to this site: api/admin/media/[id]/upload.
  grantUpload: async () => null,
  async write(key, body) {
    for (let n = 0; n * UPLOAD_PART < body.length; n++) {
      await writePart(key, n, body.subarray(n * UPLOAD_PART, (n + 1) * UPLOAD_PART));
    }
  },
  async size(key) {
    await connectDatabase();
    const [total] = await FileChunk.aggregate<{ size: number }>([
      { $match: { file: key } },
      { $group: { _id: null, size: { $sum: { $binarySize: "$data" } } } },
    ]);
    return total?.size ?? null;
  },
  async read(key) {
    await connectDatabase();
    const chunks = await FileChunk.find({ file: key }).sort({ n: 1 }).lean();
    return chunks.length ? Buffer.concat(chunks.map(({ data }) => data.value())) : null;
  },
  async remove(key) {
    await connectDatabase();
    await FileChunk.deleteMany({ file: key });
  },
};
