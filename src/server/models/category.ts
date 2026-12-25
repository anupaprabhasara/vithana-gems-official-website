import "server-only";
import mongoose, { Schema, type Model, type Types } from "mongoose";
import { optionalText, revision, schemaOptions, slug } from "./fields";

export type CategoryRecord = {
  _id: Types.ObjectId;
  slug: string;
  name: string;
  description: string | null;
  order: number;
  active: boolean;
  /** Holds something other than single cut and polished gems. See `rangeProblem`. */
  otherProducts: boolean;
  revision: number;
  createdAt: Date;
  updatedAt: Date;
};

const schema = new Schema<CategoryRecord>(
  {
    slug,
    name: { type: String, required: true },
    description: optionalText,
    order: { type: Number, required: true, default: 0 },
    active: { type: Boolean, required: true, default: true },
    otherProducts: { type: Boolean, required: true, default: false },
    revision,
  },
  schemaOptions,
);
schema.index({ slug: 1 }, { unique: true });
schema.index({ active: 1, order: 1, _id: 1 });

export const Category =
  (mongoose.models.Category as Model<CategoryRecord>) ??
  mongoose.model<CategoryRecord>("Category", schema);
