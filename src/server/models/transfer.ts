import "server-only";
import mongoose, { Schema, type Model, type Types } from "mongoose";
import type { StockState } from "@/lib/gem";
import {
  rowStates,
  transferFormats,
  transferKinds,
  transferStates,
  type CellChange,
  type Cells,
  type RowAction,
  type RowState,
  type TransferFormat,
  type TransferKind,
  type TransferState,
} from "@/lib/transfer";
import { optionalText, schemaOptions } from "./fields";

/** One reviewed spreadsheet, or the undoing of one. Private, and kept as a record. */
export type TransferRecord = {
  _id: Types.ObjectId;
  kind: TransferKind;
  state: TransferState;
  /** The import that a restore undoes. */
  source: Types.ObjectId | null;
  fileName: string;
  format: TransferFormat | null;
  /** The uploaded file in the file store. Never send it to a browser. */
  storageKey: string | null;
  /** SHA-256 of what was reviewed: the file, or the planned lines of a restore. */
  digest: string;
  confirmedAt: Date | null;
  finishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

const schema = new Schema<TransferRecord>(
  {
    kind: { type: String, enum: transferKinds, required: true, immutable: true },
    state: { type: String, enum: transferStates, required: true, default: "review" },
    source: { type: Schema.Types.ObjectId, ref: "Transfer", default: null, immutable: true },
    fileName: { type: String, required: true, immutable: true },
    format: { type: String, enum: [...transferFormats, null], default: null, immutable: true },
    storageKey: { ...optionalText, immutable: true },
    digest: { type: String, required: true, immutable: true },
    confirmedAt: { type: Date, default: null },
    finishedAt: { type: Date, default: null },
  },
  schemaOptions,
);
schema.index({ createdAt: -1, _id: -1 });

/** One line. What was reviewed is stored here, and exactly that is applied. */
export type TransferRowRecord = {
  _id: Types.ObjectId;
  transfer: Types.ObjectId;
  line: number;
  reference: string;
  gem: Types.ObjectId | null;
  action: RowAction;
  state: RowState;
  /** The gem's revision when it was reviewed. */
  revision: number;
  published: boolean;
  /** New values in storage units. */
  fields: Record<string, unknown>;
  stock: StockState | null;
  changes: CellChange[];
  problems: string[];
  warnings: string[];
  /** The stone before the change, as an export shows it. Null for a new one. */
  before: Cells | null;
  /** The earlier values of `fields`, private evidence included. */
  undo: { fields: Record<string, unknown>; stock: StockState | null } | null;
  /** The gem's revision right after the change. */
  appliedRevision: number | null;
};

const mixed = { type: Schema.Types.Mixed, default: null };
const texts = { type: [String], default: [] };

const rowSchema = new Schema<TransferRowRecord>(
  {
    transfer: { type: Schema.Types.ObjectId, ref: "Transfer", required: true, immutable: true },
    line: { type: Number, required: true, immutable: true },
    reference: { type: String, default: "" },
    gem: { type: Schema.Types.ObjectId, ref: "Gem", default: null },
    action: { type: String, enum: ["add", "edit", "archive"], required: true },
    state: { type: String, enum: rowStates, required: true },
    revision: { type: Number, required: true, default: 0 },
    published: { type: Boolean, required: true, default: false },
    fields: { ...mixed, default: () => ({}) },
    stock: optionalText,
    changes: { type: [Schema.Types.Mixed], default: [] } as never,
    problems: texts,
    warnings: texts,
    before: mixed as never,
    undo: mixed as never,
    appliedRevision: { type: Number, default: null },
  },
  // Empty objects are kept, so `fields` is always there.
  { versionKey: false, strict: "throw", minimize: false },
);
rowSchema.index({ transfer: 1, line: 1 }, { unique: true });
rowSchema.index({ transfer: 1, state: 1, line: 1 });

export const Transfer =
  (mongoose.models.Transfer as Model<TransferRecord>) ??
  mongoose.model<TransferRecord>("Transfer", schema);
export const TransferRow =
  (mongoose.models.TransferRow as Model<TransferRowRecord>) ??
  mongoose.model<TransferRowRecord>("TransferRow", rowSchema);
