import type { PublicationState, StockState } from "./gem";

/** The gem editor's fields, exactly as typed. Blank means "not specified". */
export const emptyGemForm = {
  name: "",
  slug: "",
  category: "",
  description: "",
  featured: false,
  carats: "",
  lengthMm: "",
  widthMm: "",
  depthMm: "",
  type: "",
  colour: "",
  shape: "",
  cut: "",
  clarity: "",
  transparency: "",
  origin: "",
  originProof: "",
  originFile: "",
  treatment: "",
  treatmentNote: "",
  treatmentProof: "",
  treatmentFile: "",
  classification: "",
  classificationProof: "",
  classificationFile: "",
  lab: "",
  reportNumber: "",
  priceUsd: "",
  priceLkr: "",
};
export type GemForm = typeof emptyGemForm;
export type GemFormField = keyof GemForm;

export const gemFormLabels: Record<GemFormField, string> = {
  name: "Name",
  slug: "Web address",
  category: "Category",
  description: "Description",
  featured: "Featured",
  carats: "Weight (ct)",
  lengthMm: "Length (mm)",
  widthMm: "Width (mm)",
  depthMm: "Depth (mm)",
  type: "Gem type",
  colour: "Colour",
  shape: "Shape",
  cut: "Cut",
  clarity: "Clarity",
  transparency: "Transparency",
  origin: "Origin",
  originProof: "Evidence for origin",
  originFile: "Evidence file for origin",
  treatment: "Treatment",
  treatmentNote: "Treatment details",
  treatmentProof: "Evidence for treatment",
  treatmentFile: "Evidence file for treatment",
  classification: "Natural or synthetic",
  classificationProof: "Evidence for natural or synthetic",
  classificationFile: "Evidence file for natural or synthetic",
  lab: "Laboratory",
  reportNumber: "Report number",
  priceUsd: "Price in USD",
  priceLkr: "Price in LKR",
};

/** The editor's view of a gem as last saved. For a new gem `id` is null. */
export type SavedGem = {
  id: string | null;
  reference: string;
  revision: number;
  publication: PublicationState;
  stock: StockState;
  values: GemForm;
};

const claims = ["origin", "treatment", "classification"] as const;
const choices: readonly GemFormField[] = ["category", "transparency", "treatment", "classification"];

/**
 * Only the edited fields, in the shape `updateGemSchema` reads. An untouched
 * field stays out, so it cannot overwrite a newer value.
 */
export function toGemInput(
  edits: Partial<GemForm>,
  values: GemForm,
): Record<string, unknown> {
  const input: Record<string, unknown> = { ...edits };
  for (const field of choices) if (input[field] === "") input[field] = null;
  for (const claim of claims) {
    const [proof, file] = [`${claim}Proof`, `${claim}File`] as const;
    if (proof in edits || file in edits) {
      const blank = !values[proof].trim() && !values[file];
      input[`${claim}Evidence`] = blank
        ? null
        : { note: values[proof], asset: values[file] || null };
    }
    delete input[proof];
    delete input[file];
  }
  return input;
}

/** "blue-sapphire-vg-001": readable, and unique because the reference is. */
export function suggestSlug(name: string, reference: string): string {
  const plain = (text: string) =>
    text
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  const end = plain(reference);
  const start = plain(name).slice(0, 119 - end.length).replace(/-$/, "");
  return [start, end].filter(Boolean).join("-");
}
