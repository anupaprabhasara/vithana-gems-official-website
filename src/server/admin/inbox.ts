import "server-only";
import type { HydratedDocument } from "mongoose";
import { z } from "zod";
import { enquiryStates, type EnquiryKind, type EnquiryState } from "@/lib/enquiry";
import { answeredStates, finalStates, NOTE_LENGTH } from "@/lib/inbox";
import { sriLankanDay } from "@/lib/time";
import { connectDatabase } from "../database";
import { Enquiry, type EnquiryRecord } from "../models/enquiry";
import { inTransaction, parse, refuse } from "../operations";
import { requireAdmin } from "./access";

export type InboxCounts = Record<EnquiryKind, { new: number; due: number }>;

/** What waits for the seller: new requests, and follow-ups due by today. */
export async function countInbox(): Promise<InboxCounts> {
  await requireAdmin();
  await connectDatabase();
  const today = sriLankanDay(new Date());
  const isNew = { state: "new" as const };
  const isDue = { followUpOn: { $ne: null, $lte: today } };
  const count = async (kind: EnquiryKind) => {
    const [fresh, due] = await Promise.all([
      Enquiry.countDocuments({ kind, ...isNew }),
      Enquiry.countDocuments({ kind, ...isDue }),
    ]);
    return { new: fresh, due };
  };
  const [quotation, contact] = await Promise.all([count("quotation"), count("contact")]);
  return { quotation, contact };
}

/**
 * Records where a request stands. Any later state may follow any other, so that
 * a mistake can be put right, and the history keeps every step.
 */
export async function moveEnquiry(
  reference: string,
  revision: number,
  to: EnquiryState,
): Promise<void> {
  await requireAdmin();
  await change(reference, revision, (enquiry) => {
    const from = enquiry.state;
    const states: readonly EnquiryState[] = enquiryStates[enquiry.kind];
    if (to === "new" || !states.includes(to)) {
      throw refuse("invalid", "state", "This request cannot be given that status.");
    }
    if (from === to) throw refuse("invalid", "state", "It already has that status.");
    const at = new Date();
    enquiry.state = to;
    enquiry.history.push({ from, to, at });
    if (answeredStates.includes(to)) enquiry.firstContactAt ??= at;
    if (finalStates.includes(to)) enquiry.followUpOn = null;
  });
}

const followUpSchema = z.iso.date("Enter a date.").nullable();

/** Plans the next step for a day in Sri Lanka, or clears it with null. */
export async function setFollowUp(
  reference: string,
  revision: number,
  day: string | null,
): Promise<void> {
  await requireAdmin();
  const followUpOn = parse(followUpSchema, day);
  if (followUpOn && followUpOn < sriLankanDay(new Date())) {
    throw refuse("invalid", "followUpOn", "Choose today or a later date.");
  }
  await change(reference, revision, (enquiry) => {
    if (enquiry.erasedAt) throw erased();
    enquiry.followUpOn = followUpOn;
  });
}

const noteSchema = z
  .string()
  .trim()
  .min(1, "Write a note first.")
  .max(NOTE_LENGTH, `Use ${NOTE_LENGTH} characters or fewer.`);

/** Adds a private note. Adding needs no revision, because it replaces nothing. */
export async function addNote(reference: string, input: unknown): Promise<void> {
  await requireAdmin();
  const text = parse(noteSchema, input);
  await connectDatabase();
  const { matchedCount } = await Enquiry.updateOne(
    // A note could bring back what was removed.
    { reference: String(reference), erasedAt: null },
    { $push: { notes: { text, at: new Date() } } },
  );
  if (matchedCount) return;
  throw (await Enquiry.exists({ reference: String(reference) })) ? erased() : missing();
}

const erased = () =>
  refuse("invalid", "reference", "The personal details of this request were removed.");

const missing = () => refuse("not-found", "reference", "This request no longer exists.");

/** A simultaneous change makes the transaction retry and fail the check here. */
async function change(
  reference: string,
  revision: number,
  apply: (enquiry: HydratedDocument<EnquiryRecord>) => void,
) {
  await inTransaction(async (session) => {
    const enquiry = await Enquiry.findOne({ reference: String(reference) }).session(session);
    if (!enquiry) throw missing();
    if (enquiry.revision !== revision) {
      throw refuse(
        "conflict",
        "revision",
        "This request was changed elsewhere. The page now shows the latest version. Check it and try again.",
      );
    }
    apply(enquiry);
    enquiry.revision += 1;
    await enquiry.save({ session });
  });
}
