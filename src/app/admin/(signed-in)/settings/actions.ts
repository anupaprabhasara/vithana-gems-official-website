"use server";

import { attempt, type Result } from "@/server/action-result";
import { requireAdmin } from "@/server/admin/access";
import { updateSettings } from "@/server/admin/settings";

export async function saveSettings(revision: number, input: unknown): Promise<Result<void>> {
  await requireAdmin();
  return attempt(() => updateSettings(revision, input));
}
