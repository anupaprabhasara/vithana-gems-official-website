import "server-only";
import mongoose, { Schema, type Model, type Types } from "mongoose";
import type { CountryCode } from "@/lib/countries";
import {
  contactMethods,
  enquiryKinds,
  enquiryStates,
  type ContactMethod,
  type EnquiryKind,
} from "@/lib/enquiry";
import type { PublicGem } from "@/lib/gem";
import { currencies, type Currency } from "@/lib/money";
import { positiveUnits, schemaOptions } from "./fields";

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
  state: (typeof enquiryStates)[number];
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
  createdAt: Date;
  updatedAt: Date;
};

const fixed = { type: String, required: true, immutable: true };
const optional = { type: String, default: null, immutable: true };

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
    state: { type: String, enum: enquiryStates, required: true, default: "new" },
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
  },
  schemaOptions,
);
schema.index({ reference: 1 }, { unique: true });
schema.index({ submissionKey: 1 }, { unique: true });
schema.index({ kind: 1, createdAt: -1, _id: -1 });

export const Enquiry =
  (mongoose.models.Enquiry as Model<EnquiryRecord>) ??
  mongoose.model<EnquiryRecord>("Enquiry", schema);
