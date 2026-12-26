import "server-only";
import type { ClientSession } from "mongoose";
import { z } from "zod";
import { changedFields } from "@/lib/content";
import { ERASED, erasureReasonLabels, erasureReasons, type ErasureReason } from "@/lib/privacy";
import { retentionMonths } from "@/lib/settings";
import { sriLankanDay, sriLankanTime } from "@/lib/time";
import { connectDatabase } from "../database";
import { Content, ContentVersion } from "../models/content";
import { Enquiry, type EnquiryRecord } from "../models/enquiry";
import { PrivacyEvent } from "../models/privacy-event";
import { SETTINGS_ID, StoreSettingsModel } from "../models/store-settings";
import { inTransaction, parse, refuse } from "../operations";
import { getServerSettings } from "../settings";
import { requireAdmin } from "./access";

// The only place that removes personal details. Nothing here runs by itself:
// the administrator sees what is concerned and then confirms it.

/** Requests that one confirmation may cover. */
const BATCH = 100;
const RECORD_SIZE = 50;

/**
 * Removes who wrote and what they wrote. The stone, prices, states and dates
 * stay, so the reports still add up. False when there was nothing to remove.
 */
async function erase(
  filter: object,
  reason: ErasureReason,
  session: ClientSession,
): Promise<boolean> {
  const enquiry = await Enquiry.findOne({ ...filter, erasedAt: null })
    .session(session)
    .lean();
  if (!enquiry) return false;
  const { _id, reference, revision = 1 } = enquiry;
  const now = new Date();
  const change: Partial<EnquiryRecord> = {
    name: ERASED,
    email: ERASED,
    message: null,
    subject: null,
    country: null,
    phone: null,
    contactMethod: null,
    notes: [],
    followUpOn: null,
    // Both are made from what the visitor sent.
    submissionKey: `erased:${_id}`,
    fingerprint: `erased:${_id}`,
    revision: revision + 1,
    erasedAt: now,
    updatedAt: now,
  };
  // Straight to the database, because the model never lets a request be rewritten.
  await Enquiry.collection.updateOne({ _id }, { $set: change }, { session });
  await PrivacyEvent.create([{ subject: "enquiry", reference, reason }], { session });
  return true;
}

const erasureSchema = z.strictObject({
  reference: z.string(),
  // The retention period has its own way, which checks the policy.
  reason: z.enum(erasureReasons, "Choose a reason.").exclude(["retention"], "Choose a reason."),
  confirmed: z.literal(true, "Confirm that the details may be removed for good."),
});

/** Removes the personal details of one request, whatever its age. */
export async function eraseEnquiry(input: unknown): Promise<void> {
  await requireAdmin();
  const { reference, reason } = parse(erasureSchema, input);
  const erased = await inTransaction((session) => erase({ reference }, reason, session));
  if (!erased) {
    throw refuse("not-found", "reference", "There is no such request with personal details.");
  }
}

export type RetentionPlan = {
  /** Null keeps everything. */
  months: number | null;
  /** Without the owner's confirmation this is only a trial run. */
  confirmed: boolean;
  total: number;
  /** The oldest ones, up to one batch. */
  due: { reference: string; changedAt: string }[];
};

/** What the chosen period covers now. Changes nothing. */
export async function planRetention(): Promise<RetentionPlan> {
  await requireAdmin();
  await connectDatabase();
  const { months, confirmed } = await readPolicy();
  if (months === null) return { months, confirmed, total: 0, due: [] };
  const filter = outdated(months);
  const [total, records] = await Promise.all([
    Enquiry.countDocuments(filter),
    Enquiry.find(filter)
      .sort({ updatedAt: 1, _id: 1 })
      .limit(BATCH)
      .select({ reference: 1, updatedAt: 1 })
      .lean(),
  ]);
  return {
    months,
    confirmed,
    total,
    due: records.map(({ reference, updatedAt }) => ({
      reference,
      changedAt: sriLankanTime(updatedAt),
    })),
  };
}

const chosenSchema = z.strictObject({
  references: z.array(z.string()).min(1, "There is nothing to remove.").max(BATCH),
  confirmed: z.literal(true, "Confirm that the details may be removed for good."),
});

/** Removes the details in the requests that were shown, checking each one again. */
export async function applyRetention(input: unknown): Promise<number> {
  await requireAdmin();
  const { references } = parse(chosenSchema, input);
  let erased = 0;
  for (const reference of references) {
    const done = await inTransaction(async (session) => {
      const { months, confirmed } = await readPolicy();
      if (months === null || !confirmed) {
        throw refuse(
          "invalid",
          "policy",
          "Choose a period and confirm it in Settings before anything is removed.",
        );
      }
      return erase({ reference, ...outdated(months) }, "retention", session);
    });
    if (done) erased += 1;
  }
  return erased;
}

async function readPolicy() {
  const [{ enquiryRetention }, record] = await Promise.all([
    getServerSettings(),
    StoreSettingsModel.findById(SETTINGS_ID).lean(),
  ]);
  return {
    months: retentionMonths[enquiryRetention],
    confirmed: Boolean(record?.confirmedAt?.enquiryRetention),
  };
}

/** Untouched for that long, and without a follow-up that is still to come. */
function outdated(months: number) {
  const limit = new Date();
  const date = limit.getUTCDate();
  limit.setUTCMonth(limit.getUTCMonth() - months);
  // On 29 February most years give 1 March, a day too late: back to the last of February.
  if (limit.getUTCDate() !== date) limit.setUTCDate(0);
  return {
    erasedAt: null,
    updatedAt: { $lt: limit },
    $or: [{ followUpOn: null }, { followUpOn: { $lt: sriLankanDay(new Date()) } }],
  };
}

export type TestimonialHistory = { revision: number; earlier: number };

/** Earlier versions of the testimonials still hold names and notes. */
export async function countTestimonialHistory(): Promise<TestimonialHistory> {
  await requireAdmin();
  await connectDatabase();
  const content = await Content.findById("testimonials").select({ revision: 1 }).lean();
  const revision = content?.revision ?? 0;
  const earlier = await ContentVersion.countDocuments({
    key: "testimonials",
    revision: { $lt: revision },
  });
  return { revision, earlier };
}

const historySchema = z.strictObject({
  revision: z.int().min(1),
  confirmed: z.literal(true, "Confirm that the earlier versions may be deleted for good."),
});

/** Deletes every version of the testimonials but the current one. */
export async function eraseTestimonialHistory(input: unknown): Promise<void> {
  await requireAdmin();
  const { revision } = parse(historySchema, input);
  await inTransaction(async (session) => {
    const content = await Content.findById("testimonials").session(session).lean();
    if (content?.revision !== revision) {
      throw refuse("conflict", "revision", "The testimonials were changed. Reload and try again.");
    }
    if (content.published && changedFields(content.published, content.draft).length) {
      throw refuse(
        "invalid",
        "published",
        "Visitors still see an earlier version. Publish the draft or withdraw the page first.",
      );
    }
    const { deletedCount } = await ContentVersion.deleteMany(
      { key: "testimonials", revision: { $lt: revision } },
      { session },
    );
    if (!deletedCount) throw refuse("not-found", "revision", "There are no earlier versions.");
    await PrivacyEvent.create([{ subject: "testimonials", reason: "requested" }], { session });
  });
}

/** The latest removals, newest first. */
export async function listPrivacyEvents(): Promise<{ id: string; at: string; text: string }[]> {
  await requireAdmin();
  await connectDatabase();
  const events = await PrivacyEvent.find()
    .sort({ createdAt: -1, _id: -1 })
    .limit(RECORD_SIZE)
    .lean();
  return events.map(({ _id, subject, reference, reason, createdAt }) => ({
    id: String(_id),
    at: sriLankanTime(createdAt),
    text:
      subject === "enquiry"
        ? `${reference}: ${erasureReasonLabels[reason]}`
        : "Earlier versions of the testimonials deleted",
  }));
}
