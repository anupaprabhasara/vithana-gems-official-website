import "server-only";
import mongoose, { Schema, type Model, type Types } from "mongoose";
import { contentKeys, type AnyContent, type ContentKey } from "@/lib/content";
import { revision, schemaOptions } from "./fields";

/**
 * One item of site content. The draft and the public copy are separate, so
 * saving never changes a live page. Both are checked with the schema in
 * src/lib/content.ts whenever they are written or read.
 */
export type ContentRecord = {
  _id: ContentKey;
  draft: AnyContent;
  /** What visitors see, or null. */
  published: AnyContent | null;
  /** Kept after a withdrawal. */
  publishedAt: Date | null;
  revision: number;
  createdAt: Date;
  updatedAt: Date;
};

const key = { type: String, enum: contentKeys, required: true };

const schema = new Schema<ContentRecord>(
  {
    _id: key,
    draft: { type: Schema.Types.Mixed, required: true },
    published: { type: Schema.Types.Mixed, default: null },
    publishedAt: { type: Date, default: null },
    revision,
  },
  schemaOptions,
);

export const Content =
  (mongoose.models.Content as Model<ContentRecord>) ??
  mongoose.model<ContentRecord>("Content", schema);

export const contentActions = ["saved", "published", "withdrawn", "restored"] as const;
export type ContentAction = (typeof contentActions)[number];

/** One step in the history of an item. Written once, never edited. Private. */
export type ContentVersionRecord = {
  _id: Types.ObjectId;
  key: ContentKey;
  revision: number;
  action: ContentAction;
  /** The site has one administrator, who signs in as this. */
  author: string;
  /** Names of the fields that changed. */
  changes: string[];
  /** The revision whose values were brought back. */
  restoredFrom: number | null;
  /** The whole draft after this step. */
  values: AnyContent;
  createdAt: Date;
  updatedAt: Date;
};

const versionSchema = new Schema<ContentVersionRecord>(
  {
    key: { ...key, immutable: true },
    revision: { ...revision, immutable: true },
    action: { type: String, enum: contentActions, required: true, immutable: true },
    author: { type: String, required: true, immutable: true },
    changes: { type: [String], immutable: true },
    restoredFrom: { type: Number, default: null, immutable: true },
    values: { type: Schema.Types.Mixed, required: true, immutable: true },
  },
  schemaOptions,
);
versionSchema.index({ key: 1, revision: -1 }, { unique: true });

export const ContentVersion =
  (mongoose.models.ContentVersion as Model<ContentVersionRecord>) ??
  mongoose.model<ContentVersionRecord>("ContentVersion", versionSchema);
