import "server-only";
import { z } from "zod";
import { countryNames } from "@/lib/countries";
import {
  contactMethodLabels,
  enquiryKinds,
  enquiryStates,
  type EnquiryKind,
  type EnquiryState,
} from "@/lib/enquiry";
import type { PublicationState, StockState } from "@/lib/gem";
import { searchSchema } from "@/lib/gem-list";
import { contactLinks, stateLabels, type ContactLink } from "@/lib/inbox";
import { formatMoney } from "@/lib/money";
import { dayText, sriLankanDay, sriLankanTime, startOfDay } from "@/lib/time";
import { connectDatabase } from "../database";
import { Enquiry, type EnquiryRecord } from "../models/enquiry";
import { Gem } from "../models/gem";
import { parse } from "../operations";
import { requireAdmin } from "./access";

const PAGE_SIZE = 25;

const listSchema = z.strictObject({
  kind: z.enum(enquiryKinds),
  /** Part of a reference, or of the stone or subject. */
  search: searchSchema,
  state: z.enum(["any", ...enquiryStates.quotation, ...enquiryStates.contact]),
  /** First and last day received, in Sri Lanka. */
  from: z.iso.date().nullable(),
  to: z.iso.date().nullable(),
  /** Only those whose follow-up is due today or overdue. */
  due: z.boolean(),
  page: z.int().min(1).max(10_000),
});
export type EnquiryListQuery = z.input<typeof listSchema>;

export type EnquiryRow = {
  reference: string;
  name: string;
  /** The stone or the subject. */
  about: string;
  /** The offer and the listed price at the time. */
  amounts: string | null;
  state: EnquiryState;
  receivedAt: string;
  followUp: { day: string; due: boolean } | null;
};

const aboutOf = ({ quote, subject }: Pick<EnquiryRecord, "quote" | "subject">) =>
  quote ? `${quote.name} (${quote.reference})` : (subject ?? "");

/** One page, newest first; follow-ups that are due start with the oldest date. */
export async function listEnquiries(
  input: EnquiryListQuery,
): Promise<{ enquiries: EnquiryRow[]; total: number; pages: number }> {
  await requireAdmin();
  const { kind, search, state, from, to, due, page } = parse(listSchema, input);
  await connectDatabase();
  const today = sriLankanDay(new Date());
  const text = new RegExp(search.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&"), "i");
  const filter = {
    kind,
    ...(state !== "any" && { state }),
    ...(due && { followUpOn: { $ne: null, $lte: today } }),
    ...((from || to) && {
      createdAt: {
        ...(from && { $gte: startOfDay(from) }),
        ...(to && { $lt: startOfDay(to, 1) }),
      },
    }),
    ...(search && {
      $or: ["reference", "quote.reference", "quote.name", "subject"].map((field) => ({
        [field]: text,
      })),
    }),
  };
  const [records, total] = await Promise.all([
    Enquiry.find(filter)
      .sort({ ...(due && { followUpOn: 1 }), createdAt: -1, _id: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .lean(),
    Enquiry.countDocuments(filter),
  ]);
  return {
    enquiries: records.map((record) => ({
      reference: record.reference,
      name: record.name,
      about: aboutOf(record),
      amounts: record.quote && amountsOf(record.quote),
      state: record.state,
      receivedAt: sriLankanTime(record.createdAt),
      followUp: record.followUpOn
        ? { day: dayText(record.followUpOn), due: record.followUpOn <= today }
        : null,
    })),
    total,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

function amountsOf({ listedMinor, offerMinor, currency }: NonNullable<EnquiryRecord["quote"]>) {
  const listed = `listed at ${formatMoney(listedMinor, currency)}`;
  return offerMinor ? `Offer ${formatMoney(offerMinor, currency)}, ${listed}` : `No offer, ${listed}`;
}

/** The stone today, which may differ from what the visitor saw. */
export type StoneNow = {
  id: string;
  reference: string;
  revision: number;
  stock: StockState;
  publication: PublicationState;
  price: string | null;
};

export type EnquiryView = {
  reference: string;
  revision: number;
  kind: EnquiryKind;
  state: EnquiryState;
  message: string | null;
  facts: [label: string, value: string][];
  links: ContactLink[];
  preferred: string | null;
  followUpOn: string | null;
  followUpText: string | null;
  followUpDue: boolean;
  today: string;
  /** When the personal details were removed, or null. */
  erasedAt: string | null;
  history: { at: string; text: string }[];
  notes: { at: string; text: string }[];
  stone: StoneNow | null;
};

export async function getEnquiry(reference: string): Promise<EnquiryView | null> {
  await requireAdmin();
  if (!/^[QM]-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(reference)) return null;
  await connectDatabase();
  const record = await Enquiry.findOne({ reference }).lean();
  if (!record) return null;
  const { quote, country, contactMethod } = record;
  // Requests saved before the inbox existed have none of these fields.
  const { revision = 1, history = [], notes = [], firstContactAt, followUpOn = null } =
    record as Partial<EnquiryRecord>;
  const gem = quote && (await Gem.findById(quote.gem).lean());
  const today = sriLankanDay(new Date());

  const facts: [string, string | null | undefined][] = [
    ["Received", sriLankanTime(record.createdAt)],
    ["First answered", firstContactAt ? sriLankanTime(firstContactAt) : "Not yet"],
    ["Gemstone", quote && aboutOf(record)],
    ["Listed price when asked", quote && formatMoney(quote.listedMinor, quote.currency)],
    [
      "Offer",
      quote && (quote.offerMinor ? formatMoney(quote.offerMinor, quote.currency) : "None"),
    ],
    ["Name", record.name],
    ["Country", country && countryNames[country]],
    ["Subject", record.subject],
  ];
  const price = gem && quote && (quote.currency === "USD" ? gem.priceUsdMinor : gem.priceLkrMinor);
  return {
    reference,
    revision,
    kind: record.kind,
    state: record.state,
    message: record.message,
    facts: facts.filter((fact): fact is [string, string] => Boolean(fact[1])),
    links: record.erasedAt ? [] : contactLinks({ ...record, about: aboutOf(record) }),
    preferred: contactMethod && contactMethodLabels[contactMethod],
    followUpOn,
    followUpText: followUpOn && dayText(followUpOn),
    followUpDue: followUpOn !== null && followUpOn <= today,
    today,
    erasedAt: record.erasedAt ? sriLankanTime(record.erasedAt) : null,
    history: history.map(({ from, to, at }) => ({
      at: sriLankanTime(at),
      text: `${stateLabels[from]} to ${stateLabels[to]}`,
    })),
    notes: notes.map(({ text, at }) => ({ text, at: sriLankanTime(at) })).reverse(),
    stone: gem && {
      id: String(gem._id),
      reference: gem.reference,
      revision: gem.revision,
      stock: gem.stock,
      publication: gem.publication,
      price: price ? formatMoney(price, quote!.currency) : null,
    },
  };
}
