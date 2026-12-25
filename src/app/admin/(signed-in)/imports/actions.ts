"use server";

import { attempt, type Result } from "@/server/action-result";
import { requireAdmin } from "@/server/admin/access";
import * as transfers from "@/server/admin/transfers";

export async function confirmTransfer(id: string, digest: string): Promise<Result<void>> {
  await requireAdmin();
  return attempt(() => transfers.confirmTransfer(id, digest));
}

export async function continueTransfer(id: string): Promise<Result<{ left: number }>> {
  await requireAdmin();
  return attempt(() => transfers.continueTransfer(id));
}

export async function createRestore(id: string): Promise<Result<string>> {
  await requireAdmin();
  return attempt(() => transfers.createRestore(id), false);
}

export async function discardTransfer(id: string): Promise<Result<void>> {
  await requireAdmin();
  return attempt(() => transfers.discardTransfer(id), false);
}
