import "server-only";
import type { ClientSession, QueryFilter } from "mongoose";
import { GEMS_PER_PAGE, type GemSort } from "@/lib/catalogue";
import { slugSchema } from "@/lib/gem-input";
import type { PublicGem } from "@/lib/gem";
import type { Currency } from "@/lib/money";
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
  if (!gem) return findRedirect(slug);
  const [visible] = await toPublicGems([gem]);
  return visible ? { kind: "gem", gem: visible } : null;
}

/** The same decision without the details, for the proxy to answer early. */
export async function locatePublicGem(
  slug: string,
): Promise<{ kind: "gem" } | { kind: "redirect"; slug: string } | null> {
  if (!slugSchema.safeParse(slug).success) return null;
  await connectDatabase();
  const found = await Gem.exists({ slug, publication: "published" });
  return found ? { kind: "gem" } : findRedirect(slug);
}

async function findRedirect(slug: string) {
  const redirect = await Redirect.findOne({ scope: "gem", from: slug }).lean();
  const target =
    redirect &&
    (await Gem.findOne({ _id: redirect.target, publication: "published" })
      .select({ slug: 1 })
      .lean());
  return target ? { kind: "redirect" as const, slug: target.slug } : null;
}

const published = { publication: "published" } as const;
const newest = { publishedAt: -1, _id: -1 } as const;

/** One page of the catalogue. Every order ends in _id, so pages never overlap. */
export async function listPublicGems({
  category = null,
  page,
  sort,
  currency,
}: {
  /** The id of a category from `listPublicCategories`. */
  category?: string | null;
  page: number;
  sort: GemSort;
  currency: Currency;
}): Promise<{ gems: PublicGem[]; total: number; pages: number }> {
  await connectDatabase();
  const { soldPriceDisplay } = await getServerSettings();
  // The groups follow one another as a single list.
  const groups = catalogueOrder(sort, currency, soldPriceDisplay === "hide").map(
    ({ filter, order }) => ({ filter: category ? { ...filter, category } : filter, order }),
  );
  const counts = await Promise.all(
    groups.map(({ filter }) => Gem.countDocuments(filter)),
  );

  const records: GemRecord[] = [];
  let skip = (page - 1) * GEMS_PER_PAGE;
  for (const [index, { filter, order }] of groups.entries()) {
    const wanted = GEMS_PER_PAGE - records.length;
    if (wanted > 0 && skip < counts[index]) {
      records.push(
        ...(await Gem.find(filter).sort(order).skip(skip).limit(wanted).lean()),
      );
    }
    skip = Math.max(0, skip - counts[index]);
  }
  const total = counts.reduce((sum, count) => sum + count, 0);
  return {
    gems: await toPublicGems(records),
    total,
    pages: Math.max(1, Math.ceil(total / GEMS_PER_PAGE)),
  };
}

function catalogueOrder(
  sort: GemSort,
  currency: Currency,
  soldPricesHidden: boolean,
): { filter: QueryFilter<GemRecord>; order: Record<string, 1 | -1> }[] {
  if (sort === "newest") return [{ filter: published, order: newest }];
  const field = currency === "USD" ? "priceUsdMinor" : "priceLkrMinor";
  const way = sort === "price-asc" ? 1 : -1;
  const order = { [field]: way, _id: way } as Record<string, 1 | -1>;
  if (!soldPricesHidden) return [{ filter: published, order }];
  // Its place among the others would give a hidden price away.
  return [
    { filter: { ...published, stock: { $in: ["available", "reserved"] } }, order },
    { filter: { ...published, stock: "sold" }, order: newest },
  ];
}

export type PublicCategory = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  /** Published stones in it, of every availability. */
  gems: number;
};

/** Categories with something to see, in the owner's order. */
export async function listPublicCategories(): Promise<PublicCategory[]> {
  await connectDatabase();
  const [categories, counts] = await Promise.all([
    Category.find({ active: true }).sort({ order: 1, _id: 1 }).lean(),
    Gem.aggregate<{ _id: unknown; count: number }>([
      { $match: published },
      { $group: { _id: "$category", count: { $sum: 1 } } },
    ]),
  ]);
  const used = new Map(counts.map(({ _id, count }) => [String(_id), count]));
  return categories.flatMap(({ _id, slug, name, description }) => {
    const gems = used.get(String(_id)) ?? 0;
    return gems ? [{ id: String(_id), slug, name, description, gems }] : [];
  });
}

/** The present address of a renamed category, or null. */
export async function findRenamedCategory(slug: string): Promise<string | null> {
  await connectDatabase();
  const redirect = await Redirect.findOne({ scope: "category", from: slug }).lean();
  const target =
    redirect && (await Category.findOne({ _id: redirect.target, active: true }).lean());
  return target?.slug ?? null;
}

/** Which of these addresses still lead to a listing, directly or by a redirect. */
export async function findListedSlugs(slugs: string[]): Promise<Set<string>> {
  const found = await Promise.all(
    [...new Set(slugs)].map(async (slug) => ((await locatePublicGem(slug)) ? [slug] : [])),
  );
  return new Set(found.flat());
}

/** The latest available stones. */
export async function findNewestGems(limit: number): Promise<PublicGem[]> {
  await connectDatabase();
  const available = { ...published, stock: "available" } as const;
  return toPublicGems(await Gem.find(available).sort(newest).limit(limit).lean());
}

/** Newest available stones, those of the same category first. */
export async function findAvailableGems(
  beside: Pick<PublicGem, "slug" | "category">,
  limit: number,
): Promise<PublicGem[]> {
  await connectDatabase();
  const available = {
    ...published,
    stock: "available",
    slug: { $ne: beside.slug },
  } as const;
  const category =
    beside.category && (await Category.exists({ slug: beside.category.slug }));
  const find = (filter: QueryFilter<GemRecord>, count: number) =>
    Gem.find({ ...available, ...filter }).sort(newest).limit(count).lean();

  const similar = category ? await find({ category: category._id }, limit) : [];
  const others =
    similar.length < limit
      ? await find(
          { _id: { $nin: similar.map(({ _id }) => _id) } },
          limit - similar.length,
        )
      : [];
  return toPublicGems([...similar, ...others]);
}

const MAX_FEATURED = 12;

/** Available stones in the owner's order, or null for those ticked as featured. */
export async function findFeaturedGems(references: string[] | null): Promise<PublicGem[]> {
  await connectDatabase();
  const available = { ...published, stock: "available" } as const;
  if (!references) {
    const ticked = Gem.find({ ...available, featured: true }).sort(newest).limit(MAX_FEATURED);
    return toPublicGems(await ticked.lean());
  }
  const gems = await Gem.find({ ...available, reference: { $in: references } }).lean();
  const place = (gem: GemRecord) => references.indexOf(gem.reference);
  return toPublicGems(gems.sort((one, other) => place(one) - place(other)));
}

/** Loads what the gems refer to in two queries, however many there are. */
async function toPublicGems(gems: GemRecord[]): Promise<PublicGem[]> {
  const ids = gems.flatMap((gem) => {
    const { photos, others } = assetIds(gem);
    return [...photos, ...others];
  });
  const [categories, assets, settings] = await Promise.all([
    Category.find({ _id: { $in: gems.map((gem) => gem.category) } }).lean(),
    Asset.find({ _id: { $in: ids } }).lean(),
    getServerSettings(),
  ]);
  const byId = new Map(categories.map((item) => [String(item._id), item]));
  return gems
    .map((gem) => {
      const category = byId.get(String(gem.category)) ?? null;
      return toPublicGem(gem, { category, assets }, settings);
    })
    .filter((gem) => gem !== null);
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
