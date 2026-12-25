import "server-only";
import { defaultStoreSettings, storeSettingsSchema, type StoreSettings } from "@/lib/settings";
import { connectDatabase } from "./database";
import { SETTINGS_ID, StoreSettingsModel } from "./models/store-settings";

/** For server use only: later settings may be private. */
export async function getServerSettings(): Promise<StoreSettings> {
  await connectDatabase();
  const saved = await StoreSettingsModel.findById(SETTINGS_ID).lean();
  if (!saved) return { ...defaultStoreSettings };
  return storeSettingsSchema.strip().parse(saved);
}

/** The choices a browser may receive. New settings stay private until listed. */
export function toPublicSettings(settings: StoreSettings) {
  return {
    defaultCurrency: settings.defaultCurrency,
    phoneOrWhatsApp: settings.phoneOrWhatsApp,
    soldPriceDisplay: settings.soldPriceDisplay,
  } satisfies Partial<StoreSettings>;
}
