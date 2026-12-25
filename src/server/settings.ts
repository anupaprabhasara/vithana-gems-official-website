import "server-only";
import { defaultStoreSettings, type StoreSettings } from "@/lib/settings";
import { connectDatabase } from "./database";
import {
  serverSettingsSchema,
  SETTINGS_ID,
  StoreSettingsModel,
  type ServerSettings,
} from "./models/store-settings";

/** For server use only: includes private values. */
export async function getServerSettings(): Promise<ServerSettings> {
  await connectDatabase();
  const saved = await StoreSettingsModel.findById(SETTINGS_ID).lean();
  if (!saved) return { ...defaultStoreSettings, notificationEmail: null };
  return serverSettingsSchema.strip().parse(saved);
}

/** The choices a browser may receive. New settings stay private until listed. */
export function toPublicSettings(settings: ServerSettings) {
  return {
    defaultCurrency: settings.defaultCurrency,
    phoneOrWhatsApp: settings.phoneOrWhatsApp,
    soldPriceDisplay: settings.soldPriceDisplay,
  } satisfies Partial<StoreSettings>;
}
