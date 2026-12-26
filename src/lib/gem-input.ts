import { z } from "zod";
import "./zod-in-browser";
import { parseDecimal } from "./decimal";
import {
  classifications,
  MEASURE_PLACES,
  REFERENCE_LENGTH,
  REFERENCE_PATTERN,
  transparencies,
  treatments,
} from "./gem";
import { parseMoney } from "./money";

// No field here has a default. An omitted field must stay omitted, so that
// editing one value (such as the USD price) can never reset another.

export const objectIdSchema = z
  .string()
  .regex(/^[0-9a-f]{24}$/, "Choose a valid record");

export const slugSchema = z
  .string()
  .max(120)
  .regex(
    /^[a-z0-9]+(-[a-z0-9]+)*$/,
    "Use lowercase letters, numbers and single hyphens",
  );

/** Kept as text: leading zeros in a reference are significant. */
export const referenceSchema = z
  .string()
  .trim()
  .toUpperCase()
  .max(REFERENCE_LENGTH)
  .regex(
    REFERENCE_PATTERN,
    "Use letters, numbers and single hyphens, for example VG-001",
  );

/** Blank text means "not specified" and is stored as null. */
const longText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || null)
    .nullable();

const label = z
  .string()
  .transform((value) => value.trim().replace(/\s+/g, " "))
  .pipe(z.string().max(80))
  .transform((value) => value || null)
  .nullable();

const decimal = (parse: (text: string) => number | null, message: string) =>
  z
    .string()
    .trim()
    .transform((text, context) => {
      if (text === "") return null;
      const units = parse(text);
      if (units === null) {
        context.addIssue({ code: "custom", message });
        return z.NEVER;
      }
      return units;
    })
    .nullable();

const measure = decimal(
  (text) => parseDecimal(text, MEASURE_PLACES),
  "Enter a positive number with up to 3 decimal places",
);
const price = decimal(
  parseMoney,
  "Enter a positive amount with up to 2 decimal places and no commas",
);

/** Private proof behind a claim: what was checked, and optionally the file. */
const evidence = z
  .strictObject({
    note: z.string().trim().min(1, "Describe what was checked.").max(2000),
    asset: objectIdSchema.nullable(),
  })
  .nullable();

const required = {
  slug: slugSchema,
  name: z.string().trim().min(1, "Enter a name").max(120),
};

const optional = z.strictObject({
  category: objectIdSchema.nullable(),
  description: longText(5000),
  type: label,
  carats: measure,
  lengthMm: measure,
  widthMm: measure,
  depthMm: measure,
  colour: label,
  shape: label,
  cut: label,
  clarity: label,
  transparency: z.enum(transparencies).nullable(),
  origin: label,
  originEvidence: evidence,
  treatment: z.enum(treatments).nullable(),
  treatmentNote: longText(500),
  treatmentEvidence: evidence,
  classification: z.enum(classifications).nullable(),
  classificationEvidence: evidence,
  lab: label,
  reportNumber: label,
  reportAsset: objectIdSchema.nullable(),
  gallery: z
    .array(objectIdSchema)
    .max(30)
    .refine((ids) => new Set(ids).size === ids.length, "Photo added twice"),
  cover: objectIdSchema.nullable(),
  featured: z.boolean(),
  priceUsd: price,
  priceLkr: price,
}).partial();

/** New gems always start as available drafts, so neither state is accepted. */
export const createGemSchema = optional.extend({
  ...required,
  reference: referenceSchema,
});

/** The reference is permanent and therefore absent. */
export const updateGemSchema = optional.extend({
  slug: required.slug.optional(),
  name: required.name.optional(),
});

export const categoryInputSchema = z.strictObject({
  name: z.string().trim().min(1, "Enter a name").max(80),
  slug: slugSchema,
  description: longText(1000),
  order: z.int().min(0).max(10_000),
  active: z.boolean(),
  /** Omitted stays as it was. */
  otherProducts: z.boolean().optional(),
});

/** Renames measured fields to their storage units. Omitted stays omitted. */
export function toGemFields(input: z.output<typeof updateGemSchema>) {
  const { carats, lengthMm, widthMm, depthMm, priceUsd, priceLkr, ...rest } =
    input;
  const renamed = {
    caratMilli: carats,
    lengthMicron: lengthMm,
    widthMicron: widthMm,
    depthMicron: depthMm,
    priceUsdMinor: priceUsd,
    priceLkrMinor: priceLkr,
  };
  return Object.fromEntries(
    Object.entries({ ...rest, ...renamed }).filter(
      ([, value]) => value !== undefined,
    ),
  ) as Partial<typeof rest & typeof renamed>;
}
