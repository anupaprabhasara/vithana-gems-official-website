import "server-only";
import type { ClientSession } from "mongoose";
import { slugSchema } from "@/lib/gem-input";
import type { PublicGem } from "@/lib/gem";
import { connectDatabase } from "./database";
import { Asset } from "./models/asset";
import { Category } from "./models/category";
import { Gem, type GemRecord } from "./models/gem";
import { Redirect } from "./models/redirect";
import { toPublicGem, type GemRelations } from "./public-gem";
import { getServerSettings } from "./settings";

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

export type Relational = Pick<
  GemRecord,
  | "category"
  | "gallery"
  | "cover"
  | "reportAsset"
  | "originEvidence"
  | "treatmentEvidence"
  | "classificationEvidence"
>;

export function assetIds(gem: Relational) {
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

export async function loadRelations(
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
