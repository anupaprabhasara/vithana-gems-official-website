import "server-only";
import mongoose, { Schema, type Model, type mongo } from "mongoose";

/** One piece of a file kept in a local database. MongoDB records may hold at most 16 MB each. */
export type FileChunkRecord = {
  /** The file's key and the piece's number, so no piece can be stored twice. */
  _id: string;
  file: string;
  n: number;
  data: mongo.Binary;
};

const schema = new Schema<FileChunkRecord>(
  {
    _id: { type: String, required: true },
    file: { type: String, required: true },
    n: { type: Number, required: true, min: 0 },
    data: { type: Buffer, required: true },
  },
  { versionKey: false, strict: "throw" },
);
schema.index({ file: 1, n: 1 }, { unique: true });

export const FileChunk =
  (mongoose.models.FileChunk as Model<FileChunkRecord>) ??
  mongoose.model<FileChunkRecord>("FileChunk", schema);
