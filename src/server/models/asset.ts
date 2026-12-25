import "server-only";
import mongoose, { Schema, type Model, type Types } from "mongoose";
import { optionalText, positiveUnits, revision, schemaOptions } from "./fields";

export const assetKinds = ["photo", "certificate"] as const;
export const assetStates = [
  "pending",
  "quarantined",
  "approved",
  "rejected",
  "withdrawn",
] as const;

export type AssetRecord = {
  _id: Types.ObjectId;
  kind: (typeof assetKinds)[number];
  state: (typeof assetStates)[number];
  /** Private storage location. Never send it to a browser. */
  storageKey: string;
  /** Optimised public copy. Photographs only; reports stay private. */
  publicUrl: string | null;
  alt: string | null;
  contentType: string;
  sizeBytes: number | null;
  width: number | null;
  height: number | null;
  revision: number;
  createdAt: Date;
  updatedAt: Date;
};

const schema = new Schema<AssetRecord>(
  {
    kind: { type: String, enum: assetKinds, required: true, immutable: true },
    state: { type: String, enum: assetStates, required: true, default: "pending" },
    storageKey: { type: String, required: true },
    publicUrl: {
      ...optionalText,
      validate: {
        validator(this: unknown, value: string | null) {
          const kind = (this as Partial<AssetRecord>).kind;
          return value === null || kind !== "certificate";
        },
        message: "A certificate cannot have a public address",
      },
    },
    alt: optionalText,
    contentType: { type: String, required: true },
    sizeBytes: positiveUnits,
    width: positiveUnits,
    height: positiveUnits,
    revision,
  },
  schemaOptions,
);
schema.index({ storageKey: 1 }, { unique: true });
schema.index({ kind: 1, state: 1, createdAt: -1, _id: -1 });

export const Asset =
  (mongoose.models.Asset as Model<AssetRecord>) ??
  mongoose.model<AssetRecord>("Asset", schema);
