import { id, type Fixture } from "./fixtures";

// More made-up stones for the sample shop, one for each case that the first 32 leave
// out. Every name starts with "Demo", and none describes a real stone.

const sapphires = id(1, 1);
const garnets = id(1, 2);
const spinels = id(1, 3);
const beryls = id(1, 4);
const moonstones = id(1, 5);
const rubies = id(1, 6);
const others = id(1, 7);
const accessories = id(1, 8);
const retired = id(1, 9);

export const sampleCategories = [
  { _id: rubies, slug: "demo-rubies", name: "Demo Rubies", description: "Sample text. A category may have a short description, like this one." },
  { _id: others, slug: "demo-other-stones", name: "Demo Topaz, Zircon and Other Stones" },
  // The product range in the settings keeps its drafts from being published.
  { _id: accessories, slug: "demo-accessories", name: "Demo Boxes and Loupes", otherProducts: true },
  // Hidden from visitors.
  { _id: retired, slug: "demo-retired", name: "Demo Retired Category", active: false },
  // Holds nothing yet.
  { _id: id(1, 10), slug: "demo-empty", name: "Demo Empty Category" },
];

/** A private paper in the file store. See `samples.ts`. */
export const evidencePaper = id(0x31, 1);
const proof = { note: "Demo evidence, not a real document", asset: evidencePaper };
const noted = { note: "Demo evidence: a note without a file", asset: null };
const lab = (number: string) => ({ lab: "Demo Laboratory", reportNumber: `DEMO-${number}` });

const long =
  "Sample text. This description is long on purpose, to show how a page looks when the seller has much to say about one stone. ";

type Stone = Omit<Fixture, "gem"> & { gem: { name: string } & Record<string, unknown> };

const stones: Stone[] = [
  // ------------------------------------------------ published and available
  {
    // Every fact is known, and every favourable claim has proof.
    pictures: ["#e07a5f", "#d46a50", "#b9553d"],
    report: true,
    gem: {
      name: "Demo Pink Orange Sapphire", category: sapphires, type: "Sapphire", carats: "2.035",
      lengthMm: "7.82", widthMm: "6.41", depthMm: "4.55", colour: "Pink orange", shape: "Cushion",
      cut: "Mixed", clarity: "Eye clean", transparency: "transparent",
      origin: "Demo origin", originEvidence: proof,
      treatment: "none", treatmentEvidence: proof,
      classification: "natural", classificationEvidence: noted,
      description: "Sample text. Every fact about this made-up stone is filled in.",
      featured: true, ...lab("0033"), priceUsd: "4200", priceLkr: "1310000",
    },
  },
  {
    pictures: ["#9b1b30", "#841527"],
    gem: {
      name: "Demo Filled Ruby", category: rubies, type: "Ruby", carats: "3.12", colour: "Red",
      shape: "Oval", clarity: "Included", transparency: "translucent",
      treatment: "filled", treatmentNote: "Sample text. Fractures were filled with glass.",
      classification: "natural", priceUsd: "160", priceLkr: "50000",
    },
  },
  {
    pictures: ["#b01c3a"],
    gem: {
      name: "Demo Synthetic Ruby", category: rubies, type: "Ruby", carats: "1.90", colour: "Red",
      shape: "Round", classification: "synthetic", priceUsd: "45", priceLkr: "14000",
    },
  },
  {
    pictures: ["#1f3f8f"],
    gem: {
      name: "Demo Diffused Sapphire", category: sapphires, type: "Sapphire", carats: "2.40",
      colour: "Blue", shape: "Oval", treatment: "diffused",
      treatmentNote: "Sample text. The colour lies near the surface.",
      priceUsd: "130", priceLkr: "40500",
    },
  },
  {
    pictures: ["#2e8b57", "#26744a"],
    report: true,
    gem: {
      name: "Demo Oiled Emerald", category: beryls, type: "Emerald", carats: "1.17", colour: "Green",
      shape: "Octagon", cut: "Step", treatment: "oiled", ...lab("0037"),
      priceUsd: "980", priceLkr: "306000",
    },
  },
  {
    pictures: ["#4f94cd"],
    gem: {
      name: "Demo Blue Topaz", category: others, type: "Topaz", carats: "6.30", colour: "Blue",
      shape: "Pear", treatment: "irradiated", priceUsd: "90", priceLkr: "28000",
    },
  },
  {
    pictures: ["#c77dba"],
    gem: {
      name: "Demo Coated Topaz", category: others, type: "Topaz", carats: "4.05",
      colour: "Pink violet", shape: "Cushion", treatment: "coated", priceUsd: "35", priceLkr: "11000",
    },
  },
  {
    pictures: ["#7d8f3a"],
    gem: {
      name: "Demo Green Zircon", category: others, type: "Zircon", carats: "2.75", colour: "Green",
      shape: "Round", treatment: "other", treatmentNote: "Sample text. Another treatment, described here.",
      priceUsd: "140", priceLkr: "43500",
    },
  },
  {
    pictures: ["#b59f3b"],
    gem: {
      // Letters beyond plain English, quotation marks and an ampersand.
      name: "Demo “Œil-de-chat” Chrysobéryl & Co", category: others, type: "Chrysoberyl",
      carats: "1.66", colour: "Honey yellow", shape: "Cabochon", transparency: "translucent",
      priceUsd: "720", priceLkr: "225000",
    },
  },
  {
    // The smallest weight that can be entered, and the lowest prices.
    pictures: ["#e9edf2"],
    gem: {
      name: "Demo Very Small Zircon", category: others, type: "Zircon", carats: "0.001",
      lengthMm: "0.9", widthMm: "0.9", depthMm: "0.5", colour: "Colourless", shape: "Round",
      priceUsd: "0.01", priceLkr: "1",
    },
  },
  {
    pictures: ["#3f5d4e"],
    gem: {
      name: "Demo Very Large Beryl", category: beryls, type: "Beryl", carats: "12850.755",
      lengthMm: "182.4", widthMm: "131.05", depthMm: "98.7", colour: "Greyish green",
      shape: "Octagon", transparency: "opaque", priceUsd: "1250000", priceLkr: "390000000",
    },
  },
  {
    // The longest name, a long text and as many photographs as a page shows well.
    pictures: ["#5b3f8c", "#6a4c9c", "#4d3478", "#7656a8", "#5b3f8c", "#6a4c9c", "#4d3478", "#7656a8", "#5b3f8c", "#6a4c9c", "#4d3478", "#7656a8"],
    gem: {
      name: "Demo Violet Spinel with a Name That Goes On for as Long as the Editor Allows, to Show How It Breaks on a Small Phone",
      category: spinels, type: "Spinel", carats: "3.333", colour: "Violet with a hint of grey in daylight",
      shape: "Cushion", description: `${long.repeat(4)}\n\n${long.repeat(6)}\n\n${long.repeat(3)}`,
      priceUsd: "1890", priceLkr: "590000",
    },
  },
  {
    // The report still waits for the owner's review, so visitors do not see it.
    pictures: ["#8b0000"],
    report: true,
    reportState: "quarantined",
    gem: {
      name: "Demo Garnet with a Waiting Report", category: garnets, type: "Garnet", carats: "1.48",
      colour: "Dark red", shape: "Oval", ...lab("0045"), priceUsd: "105", priceLkr: "33000",
    },
  },
  {
    // A mistaken sale was corrected. The reason is in its history.
    pictures: ["#7fa7c9"],
    gem: {
      name: "Demo Sheen Moonstone", category: moonstones, type: "Moonstone", carats: "7.20",
      colour: "Blue sheen", shape: "Cabochon", transparency: "translucent",
      priceUsd: "210", priceLkr: "65500",
    },
  },
  // ------------------------------------------------ reserved and sold
  {
    pictures: ["#6b4c9a", "#5c3f87"],
    stock: "reserved",
    report: true,
    gem: {
      name: "Demo Colour Change Garnet", category: garnets, type: "Garnet", carats: "1.02",
      colour: "Violet to red", shape: "Round", ...lab("0047"), priceUsd: "1150", priceLkr: "359000",
    },
  },
  {
    pictures: ["#a8324a"],
    stock: "reserved",
    gem: { name: "Demo Reserved Ruby", category: rubies, type: "Ruby", carats: "0.88", colour: "Red", shape: "Cushion", treatment: "heated", priceUsd: "1400", priceLkr: "437000" },
  },
  {
    pictures: ["#1a4f8b", "#164476"],
    stock: "sold",
    report: true,
    gem: { name: "Demo Sold Sapphire", category: sapphires, type: "Sapphire", carats: "3.01", colour: "Blue", shape: "Oval", treatment: "heated", ...lab("0049"), priceUsd: "2600", priceLkr: "812000" },
  },
  {
    pictures: ["#d0557d"],
    stock: "sold",
    gem: { name: "Demo Sold Spinel", category: spinels, type: "Spinel", carats: "1.25", colour: "Pink", shape: "Pear", priceUsd: "560", priceLkr: "175000" },
  },
  // ------------------------------------------------ drafts
  {
    // Complete. Only the last step is missing.
    pictures: ["#28708a"],
    publication: "draft",
    gem: { name: "Demo Finished Draft", category: others, type: "Tourmaline", carats: "1.70", colour: "Teal", shape: "Octagon", priceUsd: "330", priceLkr: "103000" },
  },
  {
    // One price is not known. Nothing may be calculated from the other.
    pictures: ["#b5651d"],
    publication: "draft",
    gem: { name: "Demo Draft without a USD Price", category: garnets, type: "Garnet", carats: "2.22", colour: "Orange", priceLkr: "78000" },
  },
  {
    // Nothing but a name.
    pictures: [],
    publication: "draft",
    gem: { name: "Demo Bare Draft" },
  },
  {
    pictures: ["#5a7d9a"],
    unreviewed: true,
    publication: "draft",
    gem: { name: "Demo Draft with a Photograph to Review", category: spinels, type: "Spinel", carats: "0.95", colour: "Grey blue", shape: "Oval", priceUsd: "240", priceLkr: "75000" },
  },
  {
    // Ready but for the category, which is outside the product range.
    pictures: ["#8a6d3b"],
    publication: "draft",
    gem: { name: "Demo Wooden Gem Box", category: accessories, description: "Sample text. Not a stone.", priceUsd: "25", priceLkr: "7800" },
  },
  {
    // Ready but for the category, which is hidden.
    pictures: ["#777f8a"],
    publication: "draft",
    gem: { name: "Demo Draft in a Hidden Category", category: retired, type: "Quartz", carats: "5.50", priceUsd: "20", priceLkr: "6200" },
  },
  {
    // Treatment details without a treatment would stay hidden, so publishing refuses them.
    pictures: ["#a26ea1"],
    publication: "draft",
    gem: { name: "Demo Draft with Loose Treatment Details", category: sapphires, type: "Sapphire", carats: "1.11", treatmentNote: "Sample text. The treatment itself was not chosen.", priceUsd: "300", priceLkr: "94000" },
  },
  // ------------------------------------------------ archived
  {
    // An import added it and was undone. See `seedTransfers` in `samples.ts`.
    pictures: ["#94a3b8"],
    publication: "archived",
    neverPublished: true,
    gem: { name: "Demo Archived Unsold Zircon", category: others, type: "Zircon", carats: "1.99", colour: "Grey", priceUsd: "80", priceLkr: "25000" },
  },
];

/** Numbered after the first 32. */
export const sampleStones: Fixture[] = stones.map((stone, index) => {
  const reference = `VG-${String(33 + index).padStart(3, "0")}`;
  return { ...stone, gem: { ...stone.gem, reference, slug: `demo-stone-${33 + index}` } };
});

/** The reference of a stone above, by its name. */
export const referenceOf = (name: string) => {
  const found = sampleStones.find(({ gem }) => gem.name === name);
  if (!found) throw new Error(`No sample stone is called ${name}.`);
  return found.gem.reference;
};
