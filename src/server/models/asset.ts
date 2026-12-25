import "server-only";
import mongoose, { Schema, type Model, type Types } from "mongoose";
import { assetKinds, assetStates, type AssetKind, type AssetState } from "@/lib/media";
import { optionalText, positiveUnits, revision, schemaOptions } from "./fields";

export type AssetRecord = {
  _id: Types.ObjectId;
  kind: AssetKind;
  state: AssetState;
  /** Private location of the untouched original. Never send it to a browser. */
  storageKey: string;
  /** Private location of the cleaned copy that the owner reviews. */
  cleanKey: string | null;
  /** Location in the public store. Kept until that copy is really gone. */
  publicKey: string | null;
  /** Optimised public copy. Photographs only; reports stay private. */
  publicUrl: string | null;
  alt: string | null;
  contentType: string;
  sizeBytes: number | null;
  width: number | null;
  height: number | null;
  /** The name on the owner's computer. Private. */
  fileName: string | null;
  /** The listing an upload is for, and the photograph it takes over from. */
  gem: Types.ObjectId | null;
  replaces: Types.ObjectId | null;
  uploadExpiresAt: Date | null;
  /** Why it was refused, or what still needs attention. */
  problem: string | null;
  reviewedAt: Date | null;
  /** Changes whenever a gem starts to use this file. */
  claimedAt: Date | null;
  revision: number;
  createdAt: Date;
  updatedAt: Date;
};

const optionalDate = { type: Date, default: null };

const schema = new Schema<AssetRecord>(
  {
    kind: { type: String, enum: assetKinds, required: true, immutable: true },
    state: { type: String, enum: assetStates, required: true, default: "pending" },
    storageKey: { type: String, required: true },
    cleanKey: optionalText,
    publicKey: optionalText,
    publicUrl: {
      ...optionalText,
      validate: {
        validator(this: unknown, value: string | null) {
          const kind = (this as Partial<AssetRecord>).kind;
          return value === null || kind === "photo";
        },
        message: "Only a photograph can have a public address",
      },
    },
    alt: optionalText,
    contentType: { type: String, required: true },
    sizeBytes: positiveUnits,
    width: positiveUnits,
    height: positiveUnits,
    fileName: optionalText,
    gem: { type: Schema.Types.ObjectId, ref: "Gem", default: null },
    replaces: { type: Schema.Types.ObjectId, ref: "Asset", default: null },
    uploadExpiresAt: optionalDate,
    problem: optionalText,
    reviewedAt: optionalDate,
    claimedAt: optionalDate,
    revision,
  },
  schemaOptions,
);
schema.index({ storageKey: 1 }, { unique: true });
schema.index({ kind: 1, state: 1, createdAt: -1, _id: -1 });
schema.index({ state: 1, createdAt: -1, _id: -1 });
schema.index({ gem: 1, state: 1 });

export const Asset =
  (mongoose.models.Asset as Model<AssetRecord>) ??
  mongoose.model<AssetRecord>("Asset", schema);
