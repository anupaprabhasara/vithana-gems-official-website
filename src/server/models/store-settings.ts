import "server-only";
import mongoose, { Schema, type Model } from "mongoose";
import { storeSettingsSchema, type SettingKey, type StoreSettings } from "@/lib/settings";
import { revision, schemaOptions } from "./fields";

/** There is exactly one settings record. */
export const SETTINGS_ID = "store";

export type StoreSettingsRecord = StoreSettings & {
  _id: typeof SETTINGS_ID;
  /** When the owner confirmed each choice. Separate from the choice itself. */
  confirmedAt: Record<SettingKey, Date | null>;
  revision: number;
  createdAt: Date;
  updatedAt: Date;
};

const choice = (key: keyof StoreSettings) => ({
  type: String,
  enum: storeSettingsSchema.shape[key].options as readonly string[],
  required: true,
});

const optionalDate = { type: Date, default: null };

const schema = new Schema<StoreSettingsRecord>(
  {
    _id: { type: String, enum: [SETTINGS_ID], required: true },
    launchInventory: choice("launchInventory"),
    defaultCurrency: choice("defaultCurrency"),
    phoneOrWhatsApp: choice("phoneOrWhatsApp"),
    soldPriceDisplay: choice("soldPriceDisplay"),
    enquiryRetention: choice("enquiryRetention"),
    confirmedAt: {
      launchInventory: optionalDate,
      defaultCurrency: optionalDate,
      phoneOrWhatsApp: optionalDate,
      soldPriceDisplay: optionalDate,
      enquiryRetention: optionalDate,
    },
    revision,
  },
  schemaOptions,
);

export const StoreSettingsModel =
  (mongoose.models.StoreSettings as Model<StoreSettingsRecord>) ??
  mongoose.model<StoreSettingsRecord>("StoreSettings", schema);
