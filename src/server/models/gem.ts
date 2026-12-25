import "server-only";
import mongoose, { Schema, type Model, type Types } from "mongoose";
import {
  classifications,
  publicationStates,
  stockStates,
  transparencies,
  treatments,
  type Classification,
  type PublicationState,
  type StockState,
  type Transparency,
  type Treatment,
} from "@/lib/gem";
import {
  optionalText,
  positiveUnits,
  revision,
  schemaOptions,
  slug,
} from "./fields";

export type Evidence = { note: string; asset: Types.ObjectId | null };

/** One physical stone. Null means the attribute is unknown. */
export type GemRecord = {
  _id: Types.ObjectId;
  reference: string;
  slug: string;
  category: Types.ObjectId | null;
  name: string;
  description: string | null;
  type: string | null;
  /** Thousandths of a carat, and thousandths of a millimetre. */
  caratMilli: number | null;
  lengthMicron: number | null;
  widthMicron: number | null;
  depthMicron: number | null;
  colour: string | null;
  shape: string | null;
  cut: string | null;
  clarity: string | null;
  transparency: Transparency | null;
  origin: string | null;
  treatment: Treatment | null;
  treatmentNote: string | null;
  classification: Classification | null;
  /** Private. See `toPublicGem` for how evidence controls each claim. */
  originEvidence: Evidence | null;
  treatmentEvidence: Evidence | null;
  classificationEvidence: Evidence | null;
  lab: string | null;
  reportNumber: string | null;
  reportAsset: Types.ObjectId | null;
  /** Display order. The cover is one of these photographs. */
  gallery: Types.ObjectId[];
  cover: Types.ObjectId | null;
  featured: boolean;
  /** Two independently entered prices, never converted into each other. */
  priceUsdMinor: number | null;
  priceLkrMinor: number | null;
  publication: PublicationState;
  /** Set once, on first publication. */
  publishedAt: Date | null;
  stock: StockState;
  /** Quotation requests so far. Private. Each request writes here on purpose. */
  quotationCount: number;
  revision: number;
  createdAt: Date;
  updatedAt: Date;
};

const evidence = {
  type: new Schema<Evidence>(
    {
      note: { type: String, required: true },
      asset: { type: Schema.Types.ObjectId, ref: "Asset", default: null },
    },
    { _id: false, strict: "throw" },
  ),
  default: null,
};
const asset = { type: Schema.Types.ObjectId, ref: "Asset", default: null };
const choice = (values: readonly string[]) => ({
  type: String,
  default: null,
  enum: [...values, null],
});

const schema = new Schema<GemRecord>(
  {
    reference: {
      type: String,
      required: true,
      immutable: true,
      match: /^[A-Z0-9]+(-[A-Z0-9]+)*$/,
    },
    slug,
    category: { type: Schema.Types.ObjectId, ref: "Category", default: null },
    name: { type: String, required: true },
    description: optionalText,
    type: { type: String, default: null },
    caratMilli: positiveUnits,
    lengthMicron: positiveUnits,
    widthMicron: positiveUnits,
    depthMicron: positiveUnits,
    colour: optionalText,
    shape: optionalText,
    cut: optionalText,
    clarity: optionalText,
    transparency: choice(transparencies),
    origin: optionalText,
    treatment: choice(treatments),
    treatmentNote: optionalText,
    classification: choice(classifications),
    originEvidence: evidence,
    treatmentEvidence: evidence,
    classificationEvidence: evidence,
    lab: optionalText,
    reportNumber: optionalText,
    reportAsset: asset,
    gallery: [{ type: Schema.Types.ObjectId, ref: "Asset" }],
    cover: asset,
    featured: { type: Boolean, required: true, default: false },
    priceUsdMinor: positiveUnits,
    priceLkrMinor: positiveUnits,
    publication: {
      type: String,
      enum: publicationStates,
      required: true,
      default: "draft",
    },
    publishedAt: { type: Date, default: null },
    stock: {
      type: String,
      enum: stockStates,
      required: true,
      default: "available",
    },
    quotationCount: { type: Number, required: true, default: 0, min: 0 },
    revision,
  },
  schemaOptions,
);

schema.index({ reference: 1 }, { unique: true });
schema.index({ slug: 1 }, { unique: true });
// Every sort ends in _id, so equal values keep one fixed order between pages.
// MongoDB reads each index in either direction.
schema.index({ publication: 1, publishedAt: -1, _id: -1 });
schema.index({ publication: 1, stock: 1, publishedAt: -1, _id: -1 });
schema.index({ publication: 1, priceUsdMinor: 1, _id: 1 });
schema.index({ publication: 1, priceLkrMinor: 1, _id: 1 });
schema.index({ publication: 1, caratMilli: 1, _id: 1 });
schema.index({ category: 1, publication: 1, publishedAt: -1, _id: -1 });
// The administrator's list.
schema.index({ updatedAt: -1, _id: -1 });

export const Gem =
  (mongoose.models.Gem as Model<GemRecord>) ??
  mongoose.model<GemRecord>("Gem", schema);
