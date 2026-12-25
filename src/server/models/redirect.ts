import "server-only";
import mongoose, { Schema, type Model, type Types } from "mongoose";
import { schemaOptions, slug } from "./fields";

export const redirectScopes = ["gem", "category"] as const;

/**
 * A retired slug. It points to the record, not to another slug, so a chain or
 * loop of redirects cannot exist.
 */
export type RedirectRecord = {
  _id: Types.ObjectId;
  scope: (typeof redirectScopes)[number];
  from: string;
  target: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

const schema = new Schema<RedirectRecord>(
  {
    scope: { type: String, enum: redirectScopes, required: true },
    from: slug,
    target: { type: Schema.Types.ObjectId, required: true },
  },
  schemaOptions,
);
schema.index({ scope: 1, from: 1 }, { unique: true });

export const Redirect =
  (mongoose.models.Redirect as Model<RedirectRecord>) ??
  mongoose.model<RedirectRecord>("Redirect", schema);
