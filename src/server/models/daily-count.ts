import "server-only";
import mongoose, { Schema, type Model } from "mongoose";

export const countSources = ["live", "test"] as const;
/** "live" is the public site. Everything else is a test. */
export type CountSource = (typeof countSources)[number];

export const countKinds = ["gem", "category", "vital"] as const;
export type CountKind = (typeof countKinds)[number];

/** One total for one day. It says nothing about who was counted. */
export type DailyCountRecord = {
  /** The four fields below, so that each total exists once. */
  _id: string;
  source: CountSource;
  /** A day in Sri Lanka, such as "2026-12-31". */
  day: string;
  kind: CountKind;
  /** The ID of a gem or category, or "LCP:mobile:good". */
  key: string;
  count: number;
};

const text = { type: String, required: true };

const schema = new Schema<DailyCountRecord>(
  {
    _id: text,
    source: { ...text, enum: countSources },
    day: { ...text, match: /^\d{4}-\d{2}-\d{2}$/ },
    kind: { ...text, enum: countKinds },
    key: text,
    count: { type: Number, required: true },
  },
  { versionKey: false, strict: "throw" },
);
schema.index({ source: 1, kind: 1, day: 1 });

export const DailyCount =
  (mongoose.models.DailyCount as Model<DailyCountRecord>) ??
  mongoose.model<DailyCountRecord>("DailyCount", schema);
