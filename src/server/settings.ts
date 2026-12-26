import "server-only";
import { defaultStoreSettings, storeSettingsSchema, type StoreSettings } from "@/lib/settings";
import { connectDatabase } from "./database";
import { SETTINGS_ID, StoreSettingsModel } from "./models/store-settings";

/** For server use only: later settings may be private. */
export async function getServerSettings(): Promise<StoreSettings> {
  await connectDatabase();
  const saved = await StoreSettingsModel.findById(SETTINGS_ID).lean();
  if (!saved) return { ...defaultStoreSettings };
  // A record saved before a setting existed has no value for it.
  return storeSettingsSchema.strip().parse({ ...defaultStoreSettings, ...saved });
}
