import "server-only";
import type { ClientSession, HydratedDocument } from "mongoose";
import { z } from "zod";
import {
  publicationMoves,
  publicationStates,
  stockMoves,
  stockStates,
  type PublicationState,
  type StockState,
} from "@/lib/gem";
import { suggestSlug } from "@/lib/gem-form";
import {
  createGemSchema,
  objectIdSchema,
  referenceSchema,
  toGemFields,
  updateGemSchema,
} from "@/lib/gem-input";
import { moneyText } from "@/lib/money";
import type { StoreSettings } from "@/lib/settings";
import { connectDatabase } from "../database";
import { assetIds, loadRelations, type Relational } from "../gems";
import { Asset } from "../models/asset";
import { Category } from "../models/category";
import { Gem, type GemRecord } from "../models/gem";
import { InventoryEvent, trackedChanges } from "../models/inventory-event";
import { Redirect } from "../models/redirect";
import {
  inTransaction,
  InventoryError,
  parse,
  refuse,
  type Problem,
} from "../operations";
import type { GemRelations } from "../public-gem";
import { getServerSettings } from "../settings";
import { requireAdmin } from "./access";

const claimsByEvidence = [
  ["originEvidence", ["origin"]],
  ["treatmentEvidence", ["treatment", "treatmentNote"]],
  ["classificationEvidence", ["classification"]],
] as const;

/** Everything still missing before a gem may be public. Empty means ready. */
export function publicationProblems(
  gem: GemRecord,
  { category, assets }: GemRelations,
): Problem[] {
  const cover = assets.find((asset) => String(asset._id) === String(gem.cover));
  const name = gem.name.trim();
  const checks: [boolean, string, string][] = [
    [
      /\p{L}{3}/u.test(name) && name.toUpperCase() !== gem.reference,
      "name",
      "Enter a name that describes the stone.",
    ],
    [category?.active === true, "category", "Choose an active category."],
    [
      cover?.kind === "photo" && cover.state === "approved",
      "cover",
      "Choose an approved cover photograph.",
    ],
    [gem.priceUsdMinor !== null, "priceUsd", "Enter the USD price."],
    [gem.priceLkrMinor !== null, "priceLkr", "Enter the LKR price."],
    // `toPublicGem` would hide such details, and with them perhaps a treatment.
    [
      !gem.treatmentNote ||
        gem.treatmentEvidence !== null ||
        (gem.treatment !== null && gem.treatment !== "none"),
      "treatment",
      "Visitors would not see the treatment details. Choose the treatment they describe, record evidence, or empty them.",
    ],
  ];
  return checks
    .filter(([passed]) => !passed)
    .map(([, field, message]) => ({ field, message }));
}

/** The product range in the settings limits what may be newly published. */
export function rangeProblem(
  category: GemRelations["category"],
  range: StoreSettings["launchInventory"],
): Problem | null {
  if (!category?.otherProducts || range === "approved-categories") return null;
  return {
    field: "category",
    message: `${category.name} holds other products. Allow them under Product range in Settings first.`,
  };
}

/** Adds an available draft. */
export async function createGem(input: unknown): Promise<GemRecord> {
  await requireAdmin();
  const { reference, ...rest } = parse(createGemSchema, input);
  return addDraft({ ...toGemFields(rest), reference });
}

/** What another stone may share. Photographs, reports and proof belong to one. */
const copiedFields = [
  "category",
  "name",
  "description",
  "type",
  "caratMilli",
  "lengthMicron",
  "widthMicron",
  "depthMicron",
  "colour",
  "shape",
  "cut",
  "clarity",
  "transparency",
  "origin",
  "treatment",
  "treatmentNote",
  "classification",
  "priceUsdMinor",
  "priceLkrMinor",
] as const satisfies (keyof GemRecord)[];

/** Starts a new draft from an existing gem, under its own reference. */
export async function duplicateGem(id: string, newReference: unknown): Promise<GemRecord> {
  await requireAdmin();
  const gemId = parse(objectIdSchema, id);
  const { reference } = parse(z.strictObject({ reference: referenceSchema }), {
    reference: newReference,
  });
  await connectDatabase();
  const source = await Gem.findById(gemId).lean();
  if (!source) throw noSuchGem();
  const copy = Object.fromEntries(copiedFields.map((field) => [field, source[field]]));
  return addDraft({ ...copy, reference, slug: suggestSlug(source.name, reference) });
}

function addDraft(fields: Record<string, unknown>, also?: Also): Promise<GemRecord> {
  return inTransaction(async (session) => {
    const gem = new Gem(fields);
    await checkSlug(gem.slug, null, session);
    checkRelations(gem, await loadRelations(gem, session), new Set());
    await claimAssets(gem, new Set(), session);
    if (gem.category) await claimCategory(gem.category, session);
    await gem.save({ session });
    await recordChanges(null, gem, null, session);
    await also?.(session, gem);
    return gem.toObject();
  });
}

/**
 * Changes only the supplied fields. `revision` must be the one the editor
 * loaded, so that two people cannot silently overwrite each other.
 */
export async function updateGem(
  id: string,
  revision: number,
  input: unknown,
): Promise<GemRecord> {
  await requireAdmin();
  const fields = toGemFields(parse(updateGemSchema, input));
  return revise(id, revision, (gem, before) => {
    gem.set(dropOldEvidence(before, fields));
  });
}

type Fields = ReturnType<typeof toGemFields>;

/** Evidence proves one specific value. A new value needs new evidence. */
export function dropOldEvidence(before: GemRecord, fields: Fields): Fields {
  const result = { ...fields };
  for (const [evidence, claims] of claimsByEvidence) {
    const changed = claims.some(
      (claim) => fields[claim] !== undefined && fields[claim] !== before[claim],
    );
    if (changed && !fields[evidence]) result[evidence] = null;
  }
  return result;
}

/** One reviewed line of a spreadsheet, or one step of undoing it. */
export type PlannedChange = {
  /** Null adds a draft. */
  gem: string | null;
  revision: number;
  fields: Record<string, unknown>;
  stock: StockState | null;
  archive: boolean;
  /** Allows a sale to be taken back, and is kept in the gem's history. */
  reason: string | null;
};

/**
 * Applies a planned change under the same rules as the editor. `also` belongs
 * to the same transaction, so the change and its record are saved together.
 */
export async function applyPlannedChange(plan: PlannedChange, also: Also): Promise<GemRecord> {
  await requireAdmin();
  const { fields, stock, archive, reason } = plan;
  if (!plan.gem) return addDraft({ ...fields, ...(stock && { stock }) }, also);
  return revise(
    plan.gem,
    plan.revision,
    (gem) => {
      gem.set(fields);
      if (stock) {
        const problem = stockProblem(gem.stock, stock, reason);
        if (problem) throw new InventoryError("invalid", [problem]);
        gem.stock = stock;
      }
      if (archive) gem.publication = "archived";
    },
    reason,
    also,
  );
}

function stockProblem(from: StockState, to: StockState, reason: string | null): Problem | null {
  if (from !== "sold" || to === "sold" || reason) return null;
  return {
    field: "stock",
    message: "This stone is sold. Correct a mistaken sale in the editor.",
  };
}

/** What `applyPlannedChange` would refuse, for a review that changes nothing. */
export function plannedProblems(
  before: GemRecord | null,
  after: GemRecord,
  relations: GemRelations,
  range: StoreSettings["launchInventory"],
  reason: string | null = null,
): Problem[] {
  if (before?.publication === "archived") return [archivedProblem];
  const problems: Problem[] = [];
  try {
    checkRelations(after, relations, before ? assetSet(before) : new Set());
  } catch (error) {
    if (!(error instanceof InventoryError)) throw error;
    problems.push(...error.problems);
  }
  if (before) {
    const stock = stockProblem(before.stock, after.stock, reason);
    if (stock) problems.push(stock);
  }
  if (after.publication === "published") {
    problems.push(...publicationProblems(after, relations));
    const moved = String(after.category) !== String(before?.category);
    const problem = moved && rangeProblem(relations.category, range);
    if (problem) problems.push(problem);
  }
  return problems;
}

const archivedProblem: Problem = {
  field: "publication",
  message: "Restore this listing before changing it.",
};

/** Publishes, unpublishes, archives or restores. Nothing is ever deleted. */
export async function setPublication(
  id: string,
  revision: number,
  to: PublicationState,
): Promise<GemRecord> {
  await requireAdmin();
  const next = parse(z.enum(publicationStates), to);
  return revise(id, revision, (gem) => {
    if (!publicationMoves[gem.publication].includes(next)) {
      throw refuse(
        "invalid",
        "publication",
        gem.publication === "archived"
          ? "Restore this listing as a draft first."
          : `This listing is already ${gem.publication}.`,
      );
    }
    gem.publication = next;
    if (next === "published") gem.publishedAt ??= new Date();
  });
}

const stockChangeSchema = z.strictObject({
  to: z.enum(stockStates),
  /** Needed only to undo a sale that was recorded by mistake. */
  correction: z
    .strictObject({
      reason: z.string().trim().min(3, "Say why the sale was a mistake.").max(300),
      confirmed: z.literal(true, "Confirm that this stone was not sold."),
    })
    .nullable(),
});

export async function changeStock(
  id: string,
  revision: number,
  input: unknown,
): Promise<GemRecord> {
  await requireAdmin();
  const { to, correction } = parse(stockChangeSchema, input);
  return revise(
    id,
    revision,
    (gem) => {
      if (gem.stock === to) {
        throw refuse("invalid", "stock", `This stone is already ${to}.`);
      }
      if (gem.stock === "sold" ? !correction : !stockMoves[gem.stock].includes(to)) {
        throw refuse("invalid", "stock", "A sold stone can only be changed as a correction.");
      }
      if (gem.stock !== "sold" && correction) {
        throw refuse("invalid", "correction", "Only a sold stone can be corrected.");
      }
      gem.stock = to;
    },
    correction?.reason ?? null,
  );
}

/** Further writes that must be saved together with the gem, or not at all. */
type Also = (session: ClientSession, after: GemRecord, before?: GemRecord) => Promise<void>;

/** The one way to change a saved gem. Every rule is checked again each time. */
function revise(
  id: string,
  revision: number,
  apply: (gem: HydratedDocument<GemRecord>, before: GemRecord) => void,
  reason: string | null = null,
  also?: Also,
): Promise<GemRecord> {
  const gemId = parse(objectIdSchema, id);
  return inTransaction(async (session) => {
    const gem = await Gem.findById(gemId).session(session);
    if (!gem) throw noSuchGem();
    if (gem.revision !== revision) {
      throw refuse(
        "conflict",
        "revision",
        "This gem was changed elsewhere. Reload it and try again.",
      );
    }
    const before = gem.toObject();
    apply(gem, before);
    if (before.publication === "archived" && gem.publication === "archived") {
      throw new InventoryError("invalid", [archivedProblem]);
    }

    const publishing =
      gem.publication === "published" && before.publication !== "published";
    const relations = await loadRelations(gem, session);
    const held = assetSet(before);
    checkRelations(gem, relations, held);
    // A published cover is protected, so claim it when either part is new.
    if (publishing || String(gem.cover) !== String(before.cover)) {
      held.delete(String(gem.cover));
    }
    await claimAssets(gem, held, session);
    if (gem.category && (publishing || String(gem.category) !== String(before.category))) {
      if (gem.publication === "published") {
        const { launchInventory } = await getServerSettings();
        const problem = rangeProblem(relations.category, launchInventory);
        if (problem) throw new InventoryError("invalid", [problem]);
      }
      await claimCategory(gem.category, session);
    }
    if (gem.publication === "published") {
      const problems = publicationProblems(gem.toObject(), relations);
      if (problems.length) throw new InventoryError("invalid", problems);
    }

    if (gem.slug !== before.slug) {
      await checkSlug(gem.slug, gem._id, session);
      await Redirect.deleteOne({ scope: "gem", from: gem.slug }, { session });
      // Only an address that has been public needs to keep working.
      if (gem.publishedAt) {
        await Redirect.create(
          [{ scope: "gem", from: before.slug, target: gem._id }],
          { session },
        );
      }
    }

    // The transaction turns a simultaneous edit into a retry, which then
    // fails the revision check above.
    gem.revision += 1;
    await gem.save({ session });
    await recordChanges(before, gem, reason, session);
    await also?.(session, gem, before);
    return gem.toObject();
  });
}

const noSuchGem = () => refuse("not-found", "id", "This gem no longer exists.");

/** Keeps a private history of price, stock and publication changes. */
async function recordChanges(
  before: GemRecord | null,
  after: GemRecord,
  reason: string | null,
  session: ClientSession,
) {
  const money = (minor: number | null) => (minor === null ? null : moneyText(minor));
  const read = (gem: GemRecord) => ({
    usd: money(gem.priceUsdMinor),
    lkr: money(gem.priceLkrMinor),
    stock: gem.stock,
    publication: gem.publication,
  });
  const now = read(after);
  // A new draft starts with no prices and nothing else worth recording.
  const old = before
    ? read(before)
    : { ...now, usd: null, lkr: null, stock: "available" as const };
  const events = trackedChanges
    .filter((change) => old[change] !== now[change])
    .map((change) => ({
      gem: after._id,
      change,
      from: old[change],
      to: now[change],
      reason: change === "stock" ? reason : null,
    }));
  if (events.length) await InventoryEvent.create(events, { session, ordered: true });
}

/** Makes deleting or hiding this category at the same moment conflict. */
async function claimCategory(category: GemRecord["_id"], session: ClientSession) {
  await Category.updateOne(
    { _id: category },
    { $set: { updatedAt: new Date() } },
    { session, timestamps: false },
  );
}

const assetSet = (gem: Relational) => {
  const { photos, others } = assetIds(gem);
  return new Set([...photos, ...others].map(String));
};

/**
 * Marks newly used files, so that withdrawing or cleaning one up at the same
 * moment conflicts with this transaction instead of slipping past it.
 */
async function claimAssets(
  gem: Relational,
  held: ReadonlySet<string>,
  session: ClientSession,
) {
  const claimed = [...assetSet(gem)].filter((id) => !held.has(id));
  if (!claimed.length) return;
  await Asset.updateMany(
    { _id: { $in: claimed } },
    { $set: { claimedAt: new Date() } },
    { session },
  );
}

/** `held` files are already in use and may stay whatever their state. */
function checkRelations(
  gem: Relational,
  relations: GemRelations,
  held: ReadonlySet<string>,
) {
  const kinds = new Map(
    relations.assets
      .filter(
        ({ _id, state }) =>
          held.has(String(_id)) || state === "quarantined" || state === "approved",
      )
      .map((asset) => [String(asset._id), asset.kind]),
  );
  const { photos, others } = assetIds(gem);
  if (gem.category && !relations.category) {
    throw refuse("invalid", "category", "This category does not exist.");
  }
  if (photos.some((id) => kinds.get(String(id)) !== "photo")) {
    throw refuse("invalid", "gallery", "A photograph could not be found.");
  }
  if (gem.cover && !photos.some((id) => String(id) === String(gem.cover))) {
    throw refuse("invalid", "cover", "The cover must be in the gallery.");
  }
  if (gem.reportAsset && kinds.get(String(gem.reportAsset)) !== "certificate") {
    throw refuse("invalid", "reportAsset", "The report could not be found.");
  }
  if (others.some((id) => !kinds.has(String(id)))) {
    throw refuse("invalid", "evidence", "An evidence file could not be found.");
  }
}

/** A retired slug still belongs to its gem, so no other gem may take it. */
async function checkSlug(
  slug: string,
  owner: GemRecord["_id"] | null,
  session: ClientSession,
) {
  const retired = await Redirect.findOne({ scope: "gem", from: slug })
    .session(session)
    .lean();
  if (retired && String(retired.target) !== String(owner)) {
    throw refuse("duplicate", "slug", "This slug is already in use.");
  }
}
