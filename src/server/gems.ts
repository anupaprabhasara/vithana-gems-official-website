import "server-only";
import mongoose, { type ClientSession } from "mongoose";
import type { z } from "zod";
import {
  createGemSchema,
  objectIdSchema,
  slugSchema,
  toGemFields,
  updateGemSchema,
} from "@/lib/gem-input";
import type { PublicGem } from "@/lib/gem";
import { connectDatabase } from "./database";
import { Asset } from "./models/asset";
import { Category } from "./models/category";
import { Gem, type GemRecord } from "./models/gem";
import { Redirect } from "./models/redirect";
import { toPublicGem, type GemRelations } from "./public-gem";
import { getServerSettings } from "./settings";

export type Problem = { field: string; message: string };

/** A refusal that is safe to show to the administrator. */
export class InventoryError extends Error {
  constructor(
    readonly code: "invalid" | "duplicate" | "conflict" | "not-found",
    readonly problems: Problem[],
  ) {
    super(problems.map((problem) => problem.message).join(" "));
    this.name = "InventoryError";
  }
}

const refuse = (
  code: InventoryError["code"],
  field: string,
  message: string,
) => new InventoryError(code, [{ field, message }]);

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
  const { reference, ...rest } = parse(createGemSchema, input);
  return inTransaction(async (session) => {
    const fields = toGemFields(rest);
    const gem = new Gem({ ...fields, reference });
    await checkSlug(gem.slug, null, session);
    checkRelations(gem, await loadRelations(gem, session));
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
    checkRelations(gem, relations);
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

export type PublicGemLookup =
  | { kind: "gem"; gem: PublicGem }
  | { kind: "redirect"; slug: string };

/** Finds a public listing by its current or a retired slug. */
export async function findPublicGem(
  slug: string,
): Promise<PublicGemLookup | null> {
  if (!slugSchema.safeParse(slug).success) return null;
  await connectDatabase();

  const gem = await Gem.findOne({ slug, publication: "published" }).lean();
  if (gem) {
    const [relations, settings] = await Promise.all([
      loadRelations(gem),
      getServerSettings(),
    ]);
    const visible = toPublicGem(gem, relations, settings);
    return visible && { kind: "gem", gem: visible };
  }

  const redirect = await Redirect.findOne({ scope: "gem", from: slug }).lean();
  const target =
    redirect &&
    (await Gem.findOne({ _id: redirect.target, publication: "published" })
      .select({ slug: 1 })
      .lean());
  return target ? { kind: "redirect", slug: target.slug } : null;
}

function parse<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  throw new InventoryError(
    "invalid",
    result.error.issues.map((issue) => ({
      field: String(issue.path[0] ?? ""),
      message: issue.message,
    })),
  );
}

async function inTransaction<T>(
  work: (session: ClientSession) => Promise<T>,
): Promise<T> {
  await connectDatabase();
  try {
    return await mongoose.connection.withSession((session) =>
      session.withTransaction(() => work(session)),
    );
  } catch (error) {
    const duplicate = error as { code?: number; keyPattern?: object };
    if (duplicate.code !== 11000) throw error;
    const field = Object.keys(duplicate.keyPattern ?? {})[0] ?? "";
    throw refuse("duplicate", field, `This ${field} is already in use.`);
  }
}

type Relational = Pick<
  GemRecord,
  | "category"
  | "gallery"
  | "cover"
  | "reportAsset"
  | "originEvidence"
  | "treatmentEvidence"
  | "classificationEvidence"
>;

function assetIds(gem: Relational) {
  return {
    photos: gem.gallery,
    others: [
      gem.reportAsset,
      gem.originEvidence?.asset,
      gem.treatmentEvidence?.asset,
      gem.classificationEvidence?.asset,
    ].filter((id) => id != null),
  };
}

async function loadRelations(
  gem: Relational,
  session: ClientSession | null = null,
): Promise<GemRelations> {
  const { photos, others } = assetIds(gem);
  // One at a time: a transaction does not support parallel operations.
  const category = gem.category
    ? await Category.findById(gem.category).session(session).lean()
    : null;
  const assets = await Asset.find({ _id: { $in: [...photos, ...others] } })
    .session(session)
    .lean();
  return { category, assets };
}

function checkRelations(gem: Relational, relations: GemRelations) {
  const kinds = new Map(
    relations.assets.map((asset) => [String(asset._id), asset.kind]),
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
