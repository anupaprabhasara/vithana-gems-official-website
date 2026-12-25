"use server";

import { attempt, type Result } from "@/server/action-result";
import { requireAdmin } from "@/server/admin/access";
import * as privacy from "@/server/admin/privacy";

export async function eraseEnquiry(input: unknown): Promise<Result<void>> {
  await requireAdmin();
  return attempt(() => privacy.eraseEnquiry(input));
}

export async function applyRetention(input: unknown): Promise<Result<number>> {
  await requireAdmin();
  return attempt(() => privacy.applyRetention(input));
}

export async function eraseTestimonialHistory(input: unknown): Promise<Result<void>> {
  await requireAdmin();
  return attempt(() => privacy.eraseTestimonialHistory(input));
}
