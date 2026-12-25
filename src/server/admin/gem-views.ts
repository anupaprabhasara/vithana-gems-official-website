import "server-only";
import {
  publicationLabels,
  stockLabels,
  formatMeasure,
  type PublicGem,
  type PublicationState,
  type StockState,
} from "@/lib/gem";
import type { SavedGem } from "@/lib/gem-form";
import { objectIdSchema } from "@/lib/gem-input";
import { gemListSchema, type GemListQuery } from "@/lib/gem-list";
import { moneyText } from "@/lib/money";
import type { StoreSettings } from "@/lib/settings";
import { sriLankanTime } from "@/lib/time";
import { connectDatabase } from "../database";
import { loadRelations } from "../gems";
import { Asset } from "../models/asset";
import { Category } from "../models/category";
import { Gem, type Evidence, type GemRecord } from "../models/gem";
import { InventoryEvent, type InventoryEventRecord } from "../models/inventory-event";
import { parse, type Problem } from "../operations";
import { toPublicGem, type GemRelations } from "../public-gem";
import { getServerSettings } from "../settings";
import { requireAdmin } from "./access";
import { publicationProblems, rangeProblem } from "./gems";

const PAGE_SIZE = 24;
const HISTORY_SIZE = 30;


export type GemRow = {
  id: string;
  reference: string;
  name: string;
  category: string | null;
  publication: PublicationState;
  stock: StockState;
  priceUsdMinor: number | null;
  priceLkrMinor: number | null;
  /** A cover that the administrator's file address can show. */
  cover: string | null;
};

/** Finds the same gems for the list and for an export of it. */
export function gemListFilter({ search, publication, stock, category }: GemListQuery) {
  const text = new RegExp(search.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&"), "i");
  return {
    publication: publication === "current" ? { $ne: "archived" as const } : publication,
    ...(stock !== "any" && { stock }),
    ...(category && { category }),
    ...(search && {
      $or: ["reference", "name", "slug", "type", "colour"].map((field) => ({ [field]: text })),
    }),
  };
}

/** One page of the inventory, most recently changed first. */
export async function listGems(
  input: GemListQuery,
): Promise<{ gems: GemRow[]; total: number; pages: number }> {
  await requireAdmin();
  const query = parse(gemListSchema, input);
  const { page } = query;
  const filter = gemListFilter(query);
  await connectDatabase();
  const [gems, total] = await Promise.all([
    Gem.find(filter)
      .sort({ updatedAt: -1, _id: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .lean(),
    Gem.countDocuments(filter),
  ]);
  const [categories, covers] = await Promise.all([
    Category.find({ _id: { $in: gems.map((gem) => gem.category) } }).lean(),
    Asset.find({
      _id: { $in: gems.map((gem) => gem.cover) },
      state: { $in: ["quarantined", "approved", "withdrawn"] },
      cleanKey: { $ne: null },
    })
      .select({ _id: 1 })
      .lean(),
  ]);
  const names = new Map(categories.map(({ _id, name }) => [String(_id), name]));
  const viewable = new Set(covers.map(({ _id }) => String(_id)));
  return {
    gems: gems.map((gem) => ({
      id: String(gem._id),
      reference: gem.reference,
      name: gem.name,
      category: names.get(String(gem.category)) ?? null,
      publication: gem.publication,
      stock: gem.stock,
      priceUsdMinor: gem.priceUsdMinor,
      priceLkrMinor: gem.priceLkrMinor,
      cover: viewable.has(String(gem.cover)) ? String(gem.cover) : null,
    })),
    total,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

export type RecentGem = Pick<GemRow, "id" | "reference" | "name" | "publication" | "stock"> & {
  changedAt: string;
};

/** The first lines of the ordinary list, with the time of the last change. */
export async function listRecentGems(limit: number): Promise<RecentGem[]> {
  await requireAdmin();
  await connectDatabase();
  const gems = await Gem.find({ publication: { $ne: "archived" } })
    .sort({ updatedAt: -1, _id: -1 })
    .limit(limit)
    .lean();
  return gems.map(({ _id, reference, name, publication, stock, updatedAt }) => ({
    id: String(_id),
    reference,
    name,
    publication,
    stock,
    changedAt: sriLankanTime(updatedAt),
  }));
}

export type DraftGem = Pick<GemRow, "id" | "reference" | "name"> & {
  /** What to do before it may be published. Empty means ready. */
  missing: string[];
};

/** The drafts changed last, each with what it still needs. */
export async function listDrafts(limit: number): Promise<DraftGem[]> {
  await requireAdmin();
  await connectDatabase();
  const [gems, settings] = await Promise.all([
    Gem.find({ publication: "draft" }).sort({ updatedAt: -1, _id: -1 }).limit(limit).lean(),
    getServerSettings(),
  ]);
  return Promise.all(
    gems.map(async (gem) => ({
      id: String(gem._id),
      reference: gem.reference,
      name: gem.name,
      missing: missingItems(gem, await loadRelations(gem), settings).map(({ message }) => message),
    })),
  );
}

const missingItems = (
  gem: GemRecord,
  relations: GemRelations,
  { launchInventory }: Pick<StoreSettings, "launchInventory">,
): Problem[] => {
  const range =
    gem.publication === "published" ? null : rangeProblem(relations.category, launchInventory);
  return [...publicationProblems(gem, relations), ...(range ? [range] : [])];
};

/** What the editor holds. Storage units become the text a person would type. */
export function toSavedGem(gem: GemRecord): SavedGem {
  const measure = (units: number | null) => (units === null ? "" : formatMeasure(units));
  const money = (minor: number | null) => (minor === null ? "" : moneyText(minor));
  const file = (evidence: Evidence | null) => (evidence?.asset ? String(evidence.asset) : "");
  return {
    id: String(gem._id),
    reference: gem.reference,
    revision: gem.revision,
    publication: gem.publication,
    stock: gem.stock,
    values: {
      name: gem.name,
      slug: gem.slug,
      category: gem.category ? String(gem.category) : "",
      description: gem.description ?? "",
      featured: gem.featured,
      carats: measure(gem.caratMilli),
      lengthMm: measure(gem.lengthMicron),
      widthMm: measure(gem.widthMicron),
      depthMm: measure(gem.depthMicron),
      type: gem.type ?? "",
      colour: gem.colour ?? "",
      shape: gem.shape ?? "",
      cut: gem.cut ?? "",
      clarity: gem.clarity ?? "",
      transparency: gem.transparency ?? "",
      origin: gem.origin ?? "",
      originProof: gem.originEvidence?.note ?? "",
      originFile: file(gem.originEvidence),
      treatment: gem.treatment ?? "",
      treatmentNote: gem.treatmentNote ?? "",
      treatmentProof: gem.treatmentEvidence?.note ?? "",
      treatmentFile: file(gem.treatmentEvidence),
      classification: gem.classification ?? "",
      classificationProof: gem.classificationEvidence?.note ?? "",
      classificationFile: file(gem.classificationEvidence),
      lab: gem.lab ?? "",
      reportNumber: gem.reportNumber ?? "",
      priceUsd: money(gem.priceUsdMinor),
      priceLkr: money(gem.priceLkrMinor),
    },
  };
}

export type HistoryEntry = { id: string; at: string; text: string };
export type GemEditorData = {
  saved: SavedGem;
  /** What is still missing before it may be published. */
  problems: Problem[];
  history: HistoryEntry[];
};

export async function getGemEditor(id: string): Promise<GemEditorData | null> {
  await requireAdmin();
  const gem = await findGem(id);
  if (!gem) return null;
  const [relations, settings, events] = await Promise.all([
    loadRelations(gem),
    getServerSettings(),
    InventoryEvent.find({ gem: gem._id })
      .sort({ createdAt: -1, _id: -1 })
      .limit(HISTORY_SIZE)
      .lean(),
  ]);
  return {
    saved: toSavedGem(gem),
    problems: missingItems(gem, relations, settings),
    history: events.map(describeEvent),
  };
}

const colomboTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Colombo",
  dateStyle: "medium",
  timeStyle: "short",
});

function describeEvent(event: InventoryEventRecord): HistoryEntry {
  const label = (value: string | null) =>
    event.change === "stock"
      ? stockLabels[value as StockState]
      : event.change === "publication"
        ? publicationLabels[value as PublicationState]
        : (value ?? "none");
  const title = {
    usd: "USD price",
    lkr: "LKR price",
    stock: "Availability",
    publication: "Listing",
  }[event.change];
  const reason = event.reason ? `. Correction: ${event.reason}` : "";
  return {
    id: String(event._id),
    at: colomboTime.format(event.createdAt),
    text: `${title}: ${label(event.from)} to ${label(event.to)}${reason}`,
  };
}

/** Exactly what visitors would receive if the gem were published now. */
export async function previewGem(id: string): Promise<PublicGem | null> {
  await requireAdmin();
  const gem = await findGem(id);
  if (!gem) return null;
  const [relations, settings] = await Promise.all([loadRelations(gem), getServerSettings()]);
  return toPublicGem({ ...gem, publication: "published" }, relations, settings);
}

async function findGem(id: string) {
  if (!objectIdSchema.safeParse(id).success) return null;
  await connectDatabase();
  return Gem.findById(id).lean();
}
