import "server-only";
import type { ClientSession } from "mongoose";
import {
  createGemSchema,
  objectIdSchema,
  toGemFields,
  updateGemSchema,
} from "@/lib/gem-input";
import { assetIds, loadRelations, type Relational } from "../gems";
import { Asset } from "../models/asset";
import { Gem, type GemRecord } from "../models/gem";
import { Redirect } from "../models/redirect";
import {
  inTransaction,
  InventoryError,
  parse,
  refuse,
  type Problem,
} from "../operations";
import type { GemRelations } from "../public-gem";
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
  const checks: [boolean, string, string][] = [
    [category?.active === true, "category", "Choose an active category."],
    [
      cover?.kind === "photo" && cover.state === "approved",
      "cover",
      "Choose an approved cover photograph.",
    ],
    [gem.priceUsdMinor !== null, "priceUsd", "Enter the USD price."],
    [gem.priceLkrMinor !== null, "priceLkr", "Enter the LKR price."],
  ];
  return checks
    .filter(([passed]) => !passed)
    .map(([, field, message]) => ({ field, message }));
}

/** Adds an available draft. */
export async function createGem(input: unknown): Promise<GemRecord> {
  await requireAdmin();
  const { reference, ...rest } = parse(createGemSchema, input);
  return inTransaction(async (session) => {
    const fields = toGemFields(rest);
    const gem = new Gem({ ...fields, reference });
    await checkSlug(gem.slug, null, session);
    checkRelations(gem, await loadRelations(gem, session), new Set());
    await claimAssets(gem, new Set(), session);
    await gem.save({ session });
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
  const gemId = parse(objectIdSchema, id);
  const fields = toGemFields(parse(updateGemSchema, input));
  return inTransaction(async (session) => {
    const gem = await Gem.findById(gemId).session(session);
    if (!gem) throw refuse("not-found", "id", "This gem no longer exists.");
    if (gem.revision !== revision) {
      throw refuse(
        "conflict",
        "revision",
        "This gem was changed elsewhere. Reload it and try again.",
      );
    }
    const before = gem.toObject();
    gem.set(fields);

    // Evidence proves one specific value. A new value needs new evidence.
    for (const [evidence, claims] of claimsByEvidence) {
      const changed = claims.some((claim) => gem[claim] !== before[claim]);
      if (changed && !fields[evidence]) gem.set(evidence, null);
    }

    const relations = await loadRelations(gem, session);
    const held = assetSet(before);
    checkRelations(gem, relations, held);
    // A cover change is claimed too, because a published cover is protected.
    if (String(gem.cover) !== String(before.cover)) held.delete(String(gem.cover));
    await claimAssets(gem, held, session);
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
    return gem.toObject();
  });
}

const assetSet = (gem: Relational) => {
  const { photos, others } = assetIds(gem);
  return new Set([...photos, ...others].map(String));
};

/**
 * Marks newly used files, so that withdrawing or cleaning one up at the same
 * moment conflicts with this transaction instead of slipping past it. Call it
 * for the cover as well before publishing a gem.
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
