"use server";

import type { SavedContent } from "@/lib/content";
import { attempt, type Failure } from "@/server/action-result";
import { requireAdmin } from "@/server/admin/access";
import * as content from "@/server/admin/content";

export type ContentResult =
  | { ok: true; value: SavedContent }
  /** `current` is the newer version that a stale change ran into. */
  | (Failure & { current: SavedContent | null });

async function answer(key: string, work: () => Promise<SavedContent>): Promise<ContentResult> {
  const result = await attempt(work);
  if (result.ok) return result;
  return { ...result, current: result.conflict ? await content.getSavedContent(key) : null };
}

export async function saveDraft(
  key: string,
  revision: number,
  values: unknown,
): Promise<ContentResult> {
  await requireAdmin();
  return answer(key, () => content.saveDraft(key, revision, values));
}

export async function publishContent(
  key: string,
  revision: number,
  confirmed: boolean,
): Promise<ContentResult> {
  await requireAdmin();
  return answer(key, () => content.publishContent(key, revision, confirmed));
}

export async function withdrawContent(key: string, revision: number): Promise<ContentResult> {
  await requireAdmin();
  return answer(key, () => content.withdrawContent(key, revision));
}

export async function restoreContent(
  key: string,
  revision: number,
  version: number,
): Promise<ContentResult> {
  await requireAdmin();
  return answer(key, () => content.restoreContent(key, revision, version));
}
