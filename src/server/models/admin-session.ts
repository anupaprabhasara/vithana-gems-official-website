import "server-only";
import mongoose, { Schema, type Model } from "mongoose";

/** One signed-in browser of the administrator. MongoDB deletes it once expired. */
export type AdminSessionRecord = {
  /** A hash of the cookie, so a copy of the database cannot sign anyone in. */
  _id: string;
  /** Names the password and authenticator key in use, so changing either ends it. */
  credentials: string;
  /** The authenticator code it was opened with. Unique: a code works only once. */
  totpStep: number;
  endedAt: Date | null;
  expiresAt: Date;
};

const schema = new Schema<AdminSessionRecord>(
  {
    _id: { type: String, required: true },
    credentials: { type: String, required: true },
    totpStep: { type: Number, required: true },
    endedAt: { type: Date, default: null },
    expiresAt: { type: Date, required: true },
  },
  { versionKey: false, strict: "throw" },
);
schema.index({ totpStep: 1 }, { unique: true });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const AdminSession =
  (mongoose.models.AdminSession as Model<AdminSessionRecord>) ??
  mongoose.model<AdminSessionRecord>("AdminSession", schema);
