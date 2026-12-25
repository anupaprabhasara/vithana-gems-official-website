import "server-only";
import { z } from "zod";
import {
  settingKeys,
  storeSettingsSchema,
  type SettingKey,
  type StoreSettings,
} from "@/lib/settings";
import { SETTINGS_ID, StoreSettingsModel } from "../models/store-settings";
import { inTransaction, InventoryError, parse, refuse } from "../operations";
import { connectDatabase } from "../database";
import { getServerSettings } from "../settings";
import { requireAdmin } from "./access";

export type SavedSettings = {
  /** 0 until the first save. */
  revision: number;
  values: StoreSettings;
  /** When the owner confirmed each choice, as text for the browser. */
  confirmedAt: Record<SettingKey, string | null>;
};

export async function getSettingsEditor(): Promise<SavedSettings> {
  await requireAdmin();
  await connectDatabase();
  const [values, record] = await Promise.all([
    getServerSettings(),
    StoreSettingsModel.findById(SETTINGS_ID).lean(),
  ]);
  return {
    revision: record?.revision ?? 0,
    values,
    confirmedAt: forEachSetting((key) => record?.confirmedAt?.[key]?.toISOString() ?? null),
  };
}

const inputSchema = z.strictObject({
  values: storeSettingsSchema,
  confirmed: z.strictObject(forEachSetting(() => z.boolean())),
});

/** Saves the four choices, and beside each whether the owner has confirmed it. */
export async function updateSettings(revision: number, input: unknown): Promise<void> {
  await requireAdmin();
  const { values, confirmed } = parse(inputSchema, input);
  try {
    await inTransaction(async (session) => {
      const saved = await StoreSettingsModel.findById(SETTINGS_ID).session(session);
      if ((saved?.revision ?? 0) !== revision) throw changedElsewhere();
      const settings = saved ?? new StoreSettingsModel({ _id: SETTINGS_ID, ...values, revision: 0 });
      const confirmedAt = forEachSetting((key) => {
        if (!confirmed[key]) return null;
        // A confirmation belongs to the choice that was made at the time.
        const kept = saved?.[key] === values[key] ? saved.confirmedAt?.[key] : null;
        return kept ?? new Date();
      });
      settings.set({ ...values, confirmedAt, revision: revision + 1 });
      await settings.save({ session });
    });
  } catch (error) {
    // Two first saves at the same moment.
    if (error instanceof InventoryError && error.code === "duplicate") throw changedElsewhere();
    throw error;
  }
}

const changedElsewhere = () =>
  refuse(
    "conflict",
    "revision",
    "The settings were changed elsewhere, so nothing was saved. Reload the page and try again.",
  );

function forEachSetting<T>(read: (key: SettingKey) => T) {
  return Object.fromEntries(settingKeys.map((key) => [key, read(key)])) as Record<SettingKey, T>;
}
