import "server-only";
import mongoose, { Schema, type Model } from "mongoose";

/** How often one sender has tried in one period. MongoDB deletes it afterwards. */
export type RateCountRecord = { _id: string; count: number; expiresAt: Date };

const schema = new Schema<RateCountRecord>(
  {
    _id: { type: String, required: true },
    count: { type: Number, required: true },
    expiresAt: { type: Date, required: true },
  },
  { versionKey: false, strict: "throw" },
);
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RateCount =
  (mongoose.models.RateCount as Model<RateCountRecord>) ??
  mongoose.model<RateCountRecord>("RateCount", schema);
