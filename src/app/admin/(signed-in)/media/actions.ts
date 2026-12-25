"use server";

import { refresh } from "next/cache";
import type { UploadGrant, UploadRequest } from "@/lib/media";
import { requireAdmin } from "@/server/admin/access";
import { updateGem } from "@/server/admin/gems";
import * as media from "@/server/admin/media";
import type { Completion } from "@/server/media/complete";
import { StorageUnavailableError } from "@/server/media/storage";
import { InventoryError } from "@/server/operations";

export type Result<T = null> =
  | { ok: true; value: T }
  | { ok: false; message: string };

/** Turns a refusal into a message. Any other failure stays in the server log. */
async function attempt<T>(
  work: () => Promise<T>,
  redraw = true,
): Promise<Result<T>> {
  try {
    return { ok: true, value: await work() };
  } catch (error) {
    if (error instanceof InventoryError || error instanceof StorageUnavailableError) {
      return { ok: false, message: error.message };
    }
    console.error("A media operation failed.", error);
    return { ok: false, message: "Something went wrong. Please try again." };
  } finally {
    if (redraw) refresh();
  }
}

export async function requestUpload(
  input: UploadRequest,
): Promise<Result<{ id: string; grant: UploadGrant }>> {
  await requireAdmin();
  return attempt(() => media.requestUpload(input), false);
}

export async function finishUpload(id: string): Promise<Result<Completion>> {
  await requireAdmin();
  return attempt(() => media.finishUpload(id));
}

export async function cancelUpload(id: string): Promise<Result<void>> {
  await requireAdmin();
  return attempt(() => media.cancelUpload(id));
}

export async function approveAsset(
  id: string,
  input: { revision: number; alt: string | null; confirmed: boolean },
): Promise<Result<void>> {
  await requireAdmin();
  return attempt(() => media.approveAsset(id, input));
}

export async function rejectAsset(
  id: string,
  input: { revision: number; reason: string },
): Promise<Result<void>> {
  await requireAdmin();
  return attempt(() => media.rejectAsset(id, input));
}

export async function withdrawAsset(id: string, revision: number): Promise<Result<void>> {
  await requireAdmin();
  return attempt(() => media.withdrawAsset(id, revision));
}

export async function updateAlt(
  id: string,
  revision: number,
  alt: string,
): Promise<Result<void>> {
  await requireAdmin();
  return attempt(() => media.updateAlt(id, revision, alt));
}

export async function attachAsset(id: string, reference: string): Promise<Result<void>> {
  await requireAdmin();
  return attempt(() => media.attachAsset(id, reference));
}

export async function deleteUnused(ids: string[]): Promise<Result<number>> {
  await requireAdmin();
  return attempt(() => media.deleteUnused(ids));
}

export async function saveGallery(
  gem: string,
  revision: number,
  input: { gallery: string[]; cover: string | null },
): Promise<Result> {
  await requireAdmin();
  return attempt(async () => {
    await updateGem(gem, revision, { gallery: input.gallery, cover: input.cover });
    return null;
  });
}

export async function removeReport(gem: string, revision: number): Promise<Result> {
  await requireAdmin();
  return attempt(async () => {
    await updateGem(gem, revision, { reportAsset: null });
    return null;
  });
}
