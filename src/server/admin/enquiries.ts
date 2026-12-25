import "server-only";
import { countryNames } from "@/lib/countries";
import { contactMethodLabels, type EnquiryKind } from "@/lib/enquiry";
import { formatMoney } from "@/lib/money";
import { sriLankanTime } from "@/lib/time";
import { connectDatabase } from "../database";
import { Enquiry } from "../models/enquiry";
import { requireAdmin } from "./access";

// A first plain view. Part 10 builds the full inbox.

const LATEST = 50;

export type EnquiryRow = {
  reference: string;
  kind: EnquiryKind;
  name: string;
  /** The stone or the subject. */
  about: string;
  receivedAt: string;
};

export async function listLatestEnquiries(): Promise<EnquiryRow[]> {
  await requireAdmin();
  await connectDatabase();
  const records = await Enquiry.find().sort({ createdAt: -1, _id: -1 }).limit(LATEST).lean();
  return records.map(({ reference, kind, name, quote, subject, createdAt }) => ({
    reference,
    kind,
    name,
    about: quote ? `${quote.name} (${quote.reference})` : (subject ?? ""),
    receivedAt: sriLankanTime(createdAt),
  }));
}

export type EnquiryView = {
  reference: string;
  kind: EnquiryKind;
  message: string | null;
  facts: [label: string, value: string][];
};

export async function getEnquiry(reference: string): Promise<EnquiryView | null> {
  await requireAdmin();
  if (!/^[QM]-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(reference)) return null;
  await connectDatabase();
  const record = await Enquiry.findOne({ reference }).lean();
  if (!record) return null;
  const { quote, country, contactMethod } = record;
  const facts: [string, string | null][] = [
    ["Received", sriLankanTime(record.createdAt)],
    ["Gemstone", quote && `${quote.name} (${quote.reference})`],
    ["Listed price", quote && formatMoney(quote.listedMinor, quote.currency)],
    [
      "Offer",
      quote && (quote.offerMinor ? formatMoney(quote.offerMinor, quote.currency) : "None"),
    ],
    ["Name", record.name],
    ["Email", record.email],
    ["Phone or WhatsApp", record.phone],
    ["Country", country && countryNames[country]],
    ["Reply by", contactMethod && contactMethodLabels[contactMethod]],
    ["Subject", record.subject],
  ];
  return {
    reference,
    kind: record.kind,
    message: record.message,
    facts: facts.filter((fact): fact is [string, string] => Boolean(fact[1])),
  };
}
