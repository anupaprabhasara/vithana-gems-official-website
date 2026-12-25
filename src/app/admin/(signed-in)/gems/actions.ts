"use server";

import type { PublicationState, StockState } from "@/lib/gem";
import type { SavedGem } from "@/lib/gem-form";
import { attempt, type Failure, type Result } from "@/server/action-result";
import { requireAdmin } from "@/server/admin/access";
import { getGemEditor, toSavedGem } from "@/server/admin/gem-views";
import * as gems from "@/server/admin/gems";

export type SaveResult =
  | { ok: true; value: SavedGem }
  /** `current` is the newer version that a stale save ran into. */
  | (Failure & { current: SavedGem | null });

export async function saveGem(
  id: string,
  revision: number,
  input: Record<string, unknown>,
): Promise<SaveResult> {
  await requireAdmin();
  const result = await attempt(async () => toSavedGem(await gems.updateGem(id, revision, input)));
  if (result.ok) return result;
  const current = result.conflict ? await getGemEditor(id) : null;
  return { ...result, current: current?.saved ?? null };
}

export async function addGem(input: Record<string, unknown>): Promise<Result<string>> {
  await requireAdmin();
  return attempt(async () => String((await gems.createGem(input))._id));
}

export async function duplicateGem(id: string, reference: string): Promise<Result<string>> {
  await requireAdmin();
  return attempt(async () => String((await gems.duplicateGem(id, reference))._id));
}

export async function setPublication(
  id: string,
  revision: number,
  to: PublicationState,
): Promise<Result> {
  await requireAdmin();
  return attempt(async () => {
    await gems.setPublication(id, revision, to);
    return null;
  });
}

export async function changeStock(
  id: string,
  revision: number,
  to: StockState,
  correction: { reason: string; confirmed: boolean } | null,
): Promise<Result> {
  await requireAdmin();
  return attempt(async () => {
    await gems.changeStock(id, revision, { to, correction });
    return null;
  });
}
