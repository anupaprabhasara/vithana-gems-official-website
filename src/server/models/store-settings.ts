import "server-only";
import mongoose, { Schema, type Model } from "mongoose";
import { z } from "zod";
import { storeSettingsSchema, type StoreSettings } from "@/lib/settings";
import { optionalText, revision, schemaOptions } from "./fields";

/** Public choices plus values that only the server may read. */
export const serverSettingsSchema = storeSettingsSchema.extend({
  /** Where enquiry alerts go. */
  notificationEmail: z.email().max(254).nullable(),
});
export type ServerSettings = z.infer<typeof serverSettingsSchema>;

/** There is exactly one settings record. */
export const SETTINGS_ID = "store";

export type StoreSettingsRecord = ServerSettings & {
  _id: typeof SETTINGS_ID;
  revision: number;
  createdAt: Date;
  updatedAt: Date;
};

const choice = (key: keyof StoreSettings) => ({
  type: String,
  enum: storeSettingsSchema.shape[key].options as readonly string[],
  required: true,
});

const schema = new Schema<StoreSettingsRecord>(
  {
    _id: { type: String, enum: [SETTINGS_ID], required: true },
    launchInventory: choice("launchInventory"),
    defaultCurrency: choice("defaultCurrency"),
    phoneOrWhatsApp: choice("phoneOrWhatsApp"),
    soldPriceDisplay: choice("soldPriceDisplay"),
    notificationEmail: optionalText,
    revision,
  },
  schemaOptions,
);

export const StoreSettingsModel =
  (mongoose.models.StoreSettings as Model<StoreSettingsRecord>) ??
  mongoose.model<StoreSettingsRecord>("StoreSettings", schema);
