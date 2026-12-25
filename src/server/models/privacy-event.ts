import "server-only";
import mongoose, { Schema, type Model, type Types } from "mongoose";
import { erasureReasons, type ErasureReason } from "@/lib/privacy";
import { schemaOptions } from "./fields";

export const privacySubjects = ["enquiry", "testimonials"] as const;

/** One removal of personal details. Written once, never edited, and names nobody. */
export type PrivacyEventRecord = {
  _id: Types.ObjectId;
  subject: (typeof privacySubjects)[number];
  /** The reference of the request. Null for the testimonials. */
  reference: string | null;
  reason: ErasureReason;
  createdAt: Date;
  updatedAt: Date;
};

const schema = new Schema<PrivacyEventRecord>(
  {
    subject: { type: String, enum: privacySubjects, required: true, immutable: true },
    reference: { type: String, default: null, immutable: true },
    reason: { type: String, enum: erasureReasons, required: true, immutable: true },
  },
  schemaOptions,
);
schema.index({ createdAt: -1, _id: -1 });

export const PrivacyEvent =
  (mongoose.models.PrivacyEvent as Model<PrivacyEventRecord>) ??
  mongoose.model<PrivacyEventRecord>("PrivacyEvent", schema);
