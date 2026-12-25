import { formatDecimal } from "./decimal";
import type { Currency } from "./money";

export const publicationStates = ["draft", "published", "archived"] as const;
export type PublicationState = (typeof publicationStates)[number];

export const stockStates = ["available", "reserved", "sold"] as const;
export type StockState = (typeof stockStates)[number];

export const publicationLabels: Record<PublicationState, string> = {
  draft: "Draft",
  published: "Published",
  archived: "Archived",
};
export const stockLabels: Record<StockState, string> = {
  available: "Available",
  reserved: "Reserved",
  sold: "Sold",
};

/** Ordinary changes. Leaving "sold" needs an explicit correction instead. */
export const stockMoves: Record<StockState, readonly StockState[]> = {
  available: ["reserved", "sold"],
  reserved: ["available", "sold"],
  sold: [],
};
export const publicationMoves: Record<PublicationState, readonly PublicationState[]> = {
  draft: ["published", "archived"],
  published: ["draft", "archived"],
  archived: ["draft"],
};

export const transparencies = ["transparent", "translucent", "opaque"] as const;
export type Transparency = (typeof transparencies)[number];
export const transparencyLabels: Record<Transparency, string> = {
  transparent: "Transparent",
  translucent: "Translucent",
  opaque: "Opaque",
};

export const classifications = ["natural", "synthetic"] as const;
export type Classification = (typeof classifications)[number];
export const classificationLabels: Record<Classification, string> = {
  natural: "Natural",
  synthetic: "Synthetic",
};

export const treatments = [
  "none",
  "heated",
  "oiled",
  "irradiated",
  "diffused",
  "filled",
  "coated",
  "other",
] as const;
export type Treatment = (typeof treatments)[number];
export const treatmentLabels: Record<Treatment, string> = {
  none: "Untreated",
  heated: "Heated",
  oiled: "Oiled",
  irradiated: "Irradiated",
  diffused: "Diffused",
  filled: "Filled",
  coated: "Coated",
  other: "Other treatment",
};

/** The form of a stone's permanent ID, for example VG-001. */
export const REFERENCE_PATTERN = /^[A-Z0-9]+(-[A-Z0-9]+)*$/;
export const REFERENCE_LENGTH = 40;
export const isReference = (value: unknown): value is string =>
  typeof value === "string" &&
  value.length <= REFERENCE_LENGTH &&
  REFERENCE_PATTERN.test(value);

/** Carats and millimetres are both stored in thousandths. */
export const MEASURE_PLACES = 3;

/** "1.52 ct": exact, without needless zeros beyond two decimal places. */
export const formatCarats = (milli: number) => `${formatMeasure(milli)} ct`;
export const formatMillimetres = (micron: number) =>
  `${formatMeasure(micron)} mm`;

/** "1.52", as it is typed into a form. */
export function formatMeasure(units: number): string {
  return formatDecimal(units, MEASURE_PLACES).replace(/0$/, "");
}

/** A quotation needs a public listing and a stone that is still free. */
export function canRequestQuote(gem: {
  publication: PublicationState;
  stock: StockState;
}): boolean {
  return gem.publication === "published" && gem.stock === "available";
}

export type PublicPhoto = {
  url: string;
  alt: string;
  width: number | null;
  height: number | null;
};

/** Everything a visitor may see. Null means "not specified". */
export type PublicGem = {
  reference: string;
  slug: string;
  name: string;
  description: string | null;
  category: { name: string; slug: string } | null;
  type: string | null;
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
  report: { lab: string; number: string } | null;
  cover: PublicPhoto | null;
  gallery: PublicPhoto[];
  featured: boolean;
  stock: StockState;
  quotable: boolean;
  /** Listed prices in minor units. Null when a sold price is hidden. */
  prices: Record<Currency, number> | null;
  publishedAt: string | null;
};
