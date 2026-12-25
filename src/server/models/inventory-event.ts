import "server-only";
import mongoose, { Schema, type Model, type Types } from "mongoose";
import { optionalText, schemaOptions } from "./fields";

export const trackedChanges = ["usd", "lkr", "stock", "publication"] as const;

/** One protected change to a gem. Written once, never edited. Private. */
export type InventoryEventRecord = {
  _id: Types.ObjectId;
  gem: Types.ObjectId;
  change: (typeof trackedChanges)[number];
  /** Prices as decimal text. Null means there was none. */
  from: string | null;
  to: string | null;
  /** Given when a mistaken sale is corrected. */
  reason: string | null;
  createdAt: Date;
  updatedAt: Date;
};

const schema = new Schema<InventoryEventRecord>(
  {
    gem: { type: Schema.Types.ObjectId, ref: "Gem", required: true, immutable: true },
    change: { type: String, enum: trackedChanges, required: true, immutable: true },
    from: { ...optionalText, immutable: true },
    to: { ...optionalText, immutable: true },
    reason: { ...optionalText, immutable: true },
  },
  schemaOptions,
);
schema.index({ gem: 1, createdAt: -1, _id: -1 });

export const InventoryEvent =
  (mongoose.models.InventoryEvent as Model<InventoryEventRecord>) ??
  mongoose.model<InventoryEventRecord>("InventoryEvent", schema);
