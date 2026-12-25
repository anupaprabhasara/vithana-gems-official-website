import "server-only";
import mongoose, { Schema, type Model, type Types } from "mongoose";
import type { CountryCode } from "@/lib/countries";
import {
  contactMethods,
  enquiryKinds,
  enquiryStates,
  type ContactMethod,
  type EnquiryKind,
  type EnquiryState,
} from "@/lib/enquiry";
import type { PublicGem } from "@/lib/gem";
import { currencies, type Currency } from "@/lib/money";
import { positiveUnits, revision, schemaOptions } from "./fields";

/** The stone as the visitor saw it. Later changes to the gem never reach it. */
export type QuoteSnapshot = {
  gem: Types.ObjectId;
  gemRevision: number;
  currency: Currency;
  /** The listed price in that currency, read by the server. */
  listedMinor: number;
  offerMinor: number | null;
} & Pick<
  PublicGem,
  | "reference"
  | "slug"
  | "name"
  | "type"
  | "caratMilli"
  | "colour"
  | "shape"
  | "origin"
  | "treatment"
  | "classification"
>;

/** A visitor's request. Private: it holds personal details. */
export type EnquiryRecord = {
  _id: Types.ObjectId;
  /** Given to the visitor. Random, so it says nothing about other requests. */
  reference: string;
  kind: EnquiryKind;
  state: EnquiryState;
  /** Together these recognise a request that is sent again. */
  submissionKey: string;
  fingerprint: string;
  name: string;
  email: string;
  message: string | null;
  /** General messages only. */
  subject: string | null;
  /** Quotations only. */
  country: CountryCode | null;
  phone: string | null;
  contactMethod: ContactMethod | null;
  quote: QuoteSnapshot | null;
  // The seller's own work on it. Requests saved before the inbox existed have
  // none of these fields until they are first changed.
  revision: number;
  /** Every change of state, oldest first. Only added to. */
  history: { from: EnquiryState; to: EnquiryState; at: Date }[];
  /** When the seller first recorded an answer. Never changes afterwards. */
  firstContactAt: Date | null;
  /** A day in Sri Lanka, such as "2026-12-31". */
  followUpOn: string | null;
  /** Only added to. */
  notes: { text: string; at: Date }[];
  /** When the personal details were removed. Only `admin/privacy.ts` does that. */
  erasedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

const fixed = { type: String, required: true, immutable: true };
const optional = { type: String, default: null, immutable: true };

const states = [...new Set(Object.values(enquiryStates).flat())];
const entry = { _id: false, strict: "throw" } as const;
const moment = { type: Date, required: true, immutable: true };

const quote = new Schema<QuoteSnapshot>(
  {
    gem: { type: Schema.Types.ObjectId, ref: "Gem", required: true, immutable: true },
    gemRevision: { type: Number, required: true, immutable: true },
    currency: { ...fixed, enum: currencies },
    listedMinor: { ...positiveUnits, required: true, immutable: true },
    offerMinor: { ...positiveUnits, immutable: true },
    reference: fixed,
    slug: fixed,
    name: fixed,
    type: optional,
    caratMilli: { ...positiveUnits, immutable: true },
    colour: optional,
    shape: optional,
    origin: optional,
    treatment: optional,
    classification: optional,
  },
  { _id: false, strict: "throw" },
);

const schema = new Schema<EnquiryRecord>(
  {
    reference: fixed,
    kind: { ...fixed, enum: enquiryKinds },
    state: { type: String, enum: states, required: true, default: "new" },
    submissionKey: fixed,
    fingerprint: fixed,
    name: fixed,
    email: fixed,
    message: optional,
    subject: optional,
    country: optional,
    phone: optional,
    contactMethod: { ...optional, enum: [...contactMethods, null] },
    quote: { type: quote, default: null, immutable: true },
    revision,
    history: [
      new Schema(
        { from: { ...fixed, enum: states }, to: { ...fixed, enum: states }, at: moment },
        entry,
      ),
    ],
    firstContactAt: { type: Date, default: null },
    followUpOn: { type: String, default: null, match: /^\d{4}-\d{2}-\d{2}$/ },
    notes: [new Schema({ text: fixed, at: moment }, entry)],
    erasedAt: { type: Date, default: null },
  },
  schemaOptions,
);
schema.index({ reference: 1 }, { unique: true });
schema.index({ submissionKey: 1 }, { unique: true });
schema.index({ kind: 1, createdAt: -1, _id: -1 });
schema.index({ state: 1, kind: 1, createdAt: -1, _id: -1 });
schema.index({ followUpOn: 1 });

export const Enquiry =
  (mongoose.models.Enquiry as Model<EnquiryRecord>) ??
  mongoose.model<EnquiryRecord>("Enquiry", schema);
