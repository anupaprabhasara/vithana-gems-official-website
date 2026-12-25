"use server";

import type { EnquiryState } from "@/lib/enquiry";
import { attempt, type Result } from "@/server/action-result";
import { requireAdmin } from "@/server/admin/access";
import * as inbox from "@/server/admin/inbox";

export async function moveEnquiry(
  reference: string,
  revision: number,
  to: EnquiryState,
): Promise<Result> {
  await requireAdmin();
  return attempt(async () => {
    await inbox.moveEnquiry(reference, revision, to);
    return null;
  });
}

export async function setFollowUp(
  reference: string,
  revision: number,
  day: string | null,
): Promise<Result> {
  await requireAdmin();
  return attempt(async () => {
    await inbox.setFollowUp(reference, revision, day);
    return null;
  });
}

export async function addNote(reference: string, text: string): Promise<Result> {
  await requireAdmin();
  return attempt(async () => {
    await inbox.addNote(reference, text);
    return null;
  });
}
