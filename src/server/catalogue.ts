import "server-only";
import { Types, type PipelineStage, type QueryFilter } from "mongoose";
import {
  fixedOptions,
  GEMS_PER_PAGE,
  listFilters,
  type CatalogueQuery,
  type Cursor,
  type Facets,
  type FilterKey,
  type FilterOption,
  type ListFilter,
} from "@/lib/catalogue";
import type { PublicGem } from "@/lib/gem";
import type { Currency } from "@/lib/money";
import { connectDatabase } from "./database";
import { toPublicGems } from "./gems";
import { Asset } from "./models/asset";
import { Category } from "./models/category";
import { Gem, type GemRecord } from "./models/gem";
import { getServerSettings } from "./settings";

// Everything here is built from parsed values, never from the address itself.

type Filter = QueryFilter<GemRecord>;
type SortField = "publishedAt" | "caratMilli" | "priceUsdMinor" | "priceLkrMinor";
/** Groups follow one another as a single list. Each ends in _id, so pages never overlap. */
type Group = { filter: Filter; field: SortField; way: 1 | -1 };

const PUBLISHED: Filter = { publication: "published" };
const NOTHING: Filter = { _id: { $in: [] } };
const both = (...filters: Filter[]): Filter => ({ $and: filters });

/**
 * The stones on which a visitor can see each fact, as `toPublicGem` decides. A
 * filter or a count on any other stone would reveal a claim without evidence.
 */
const stated: Record<ListFilter, Filter> = {
  type: { type: { $ne: null } },
  colour: { colour: { $ne: null } },
  shape: { shape: { $ne: null } },
  cut: { cut: { $ne: null } },
  clarity: { clarity: { $ne: null } },
  origin: { origin: { $ne: null }, originEvidence: { $ne: null } },
  transparency: { transparency: { $ne: null } },
  treatment: {
    $or: [
      { treatment: { $nin: [null, "none"] } },
      { treatment: "none", treatmentEvidence: { $ne: null } },
    ],
  },
  classification: {
    $or: [
      { classification: "synthetic" },
      { classification: "natural", classificationEvidence: { $ne: null } },
    ],
  },
  stock: {},
};

export type CatalogueResult = {
  gems: PublicGem[];
  total: number;
  /** The place of the first stone on this page, counted from 1. */
  first: number;
  previous: Cursor | null;
  next: Cursor | null;
  facets: Facets;
  /** Only without results: filters whose removal alone brings some, best first. */
  removals: { key: FilterKey; count: number }[];
};

/** One page of the catalogue, with the number of stones behind each filter. */
export async function searchCatalogue(
  query: CatalogueQuery,
  /** `category` is an id from `listPublicCategories`. */
  { currency, category = null }: { currency: Currency; category?: string | null },
): Promise<CatalogueResult> {
  await connectDatabase();
  const [{ soldPriceDisplay }, ranks, reported] = await Promise.all([
    getServerSettings(),
    query.q ? searchRanks(query.q) : null,
    withReport(),
  ]);
  const priceField = currency === "USD" ? "priceUsdMinor" : "priceLkrMinor";
  // A stone without a visible price is in no price range and has no place in a
  // price order. Otherwise a hidden price could be found by trying limits.
  const priced: Filter = {
    [priceField]: { $gt: 0 },
    ...(soldPriceDisplay === "hide" && { stock: { $in: ["available", "reserved"] } }),
  };

  const conditions = new Map<FilterKey, Filter>();
  if (ranks) conditions.set("q", ranks.length ? { $or: ranks } : NOTHING);
  if (category) conditions.set("category", { category: new Types.ObjectId(category) });
  const { minPrice, maxPrice, minCarat, maxCarat } = query;
  if (minPrice !== null || maxPrice !== null) {
    conditions.set("price", both(priced, { [priceField]: between(minPrice, maxPrice) }));
  }
  if (minCarat !== null || maxCarat !== null) {
    conditions.set("carats", { caratMilli: between(minCarat, maxCarat) });
  }
  if (query.report) conditions.set("report", reported);
  for (const key of listFilters) {
    const values = query.lists[key];
    if (values?.length) conditions.set(key, both(stated[key], { [key]: oneOf(key, values) }));
  }
  const without = (key?: FilterKey) =>
    both(PUBLISHED, ...[...conditions].flatMap(([name, item]) => (name === key ? [] : [item])));

  const groups = orderedGroups(query, without(), { ranks, priced, priceField });
  const [page, facets] = await Promise.all([
    readPage(groups, query.cursor),
    countFacets(query, conditions, reported),
  ]);
  const removals = page.total
    ? []
    : await Promise.all(
        [...conditions.keys()].map(async (key) => ({
          key,
          count: await Gem.countDocuments(without(key)),
        })),
      );
  return {
    ...page,
    facets,
    removals: removals.filter(({ count }) => count).sort((a, b) => b.count - a.count),
  };
}

const between = (from: number | null, to: number | null) => ({
  // Matches no stone whose value is unknown.
  $gt: 0,
  ...(from !== null && { $gte: from }),
  ...(to !== null && { $lte: to }),
});

const escaped = (text: string) => text.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&");

const oneOf = (key: ListFilter, values: string[]) => ({
  $in: fixedOptions(key) ? values : values.map((value) => new RegExp(`^${escaped(value)}$`, "i")),
});

/** Visible to visitors only with an approved file, a laboratory and a number. */
async function withReport(): Promise<Filter> {
  const files = await Asset.find({ kind: "certificate", state: "approved" })
    .select({ _id: 1 })
    .lean();
  return {
    reportAsset: { $in: files.map(({ _id }) => _id) },
    lab: { $nin: [null, ""] },
    reportNumber: { $nin: [null, ""] },
  };
}

const accents: Record<string, string> = {
  a: "aàáâãäåā",
  c: "cç",
  e: "eèéêëē",
  i: "iìíîïī",
  n: "nñ",
  o: "oòóôõöōø",
  s: "sśš",
  u: "uùúûüū",
  y: "yýÿ",
  z: "zźžż",
};
const MAX_WORDS = 8;

/**
 * What a search finds, from the best match to the weakest: the stone with this
 * exact ID; names that start with the words in this order; names that hold them
 * all; and stones where the name and the category hold them together. A word
 * matches the start of a word. Case, accents and punctuation do not matter.
 */
async function searchRanks(q: string): Promise<Filter[]> {
  const words = (
    q.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? []
  ).slice(0, MAX_WORDS);
  const ranks: Filter[] = [];
  const reference = q.toUpperCase();
  if (/^[A-Z0-9]+(-[A-Z0-9]+)*$/.test(reference)) ranks.push({ reference });
  if (words.length === 0) return ranks;

  // Letters and digits only, so nothing needs escaping.
  const patterns = words.map((word) => word.replace(/[a-z]/g, (letter) =>
    accents[letter] ? `[${accents[letter]}]` : letter));
  const starts = patterns.map((pattern) => new RegExp(`(^|[^a-z0-9])${pattern}`, "i"));
  const categories = await Category.find({ active: true }).select({ name: 1 }).lean();
  ranks.push(
    { name: new RegExp(`^${patterns.join("[^a-z0-9]+")}`, "i") },
    both(...starts.map((name) => ({ name }))),
    both(
      ...starts.map((start) => ({
        $or: [
          { name: start },
          {
            category: {
              $in: categories.filter(({ name }) => start.test(name)).map(({ _id }) => _id),
            },
          },
        ],
      })),
    ),
  );
  return ranks;
}

function orderedGroups(
  { sort }: CatalogueQuery,
  filter: Filter,
  {
    ranks,
    priced,
    priceField,
  }: { ranks: Filter[] | null; priced: Filter; priceField: SortField },
): Group[] {
  const newest = { field: "publishedAt", way: -1 } as const;
  if (sort === "relevance" && ranks) {
    return ranks.map((rank, index) => ({
      filter: both(filter, rank, ...(index ? [{ $nor: ranks.slice(0, index) }] : [])),
      ...newest,
    }));
  }
  if (sort === "newest" || sort === "relevance") return [{ filter, ...newest }];
  const way = sort.endsWith("asc") ? 1 : -1;
  const [field, known]: [SortField, Filter] = sort.startsWith("price")
    ? [priceField, priced]
    : ["caratMilli", { caratMilli: { $gt: 0 } }];
  // Stones without a visible value come last in either direction, newest first.
  return [
    { filter: both(filter, known), field, way },
    { filter: both(filter, { $nor: [known] }), ...newest },
  ];
}

/** The stones of a group on one side of a given one. */
function beside({ filter, field, way }: Group, { key, id }: Cursor, side: 1 | -1): Filter {
  const operator = way * side === 1 ? "$gt" : "$lt";
  const value = field === "publishedAt" ? new Date(key) : key;
  return both(
    filter,
    // Lets the index start at the right place.
    { [field]: { [`${operator}e`]: value } },
    {
      $or: [
        { [field]: { [operator]: value } },
        { _id: { [operator]: new Types.ObjectId(id) } },
      ],
    } as Filter,
  );
}

async function readPage(groups: Group[], cursor: Cursor | null) {
  // A group that does not exist cannot come from a link of ours.
  const from = cursor && cursor.group < groups.length ? cursor : null;
  const side = from?.way === "before" ? -1 : 1;
  const counts = await Promise.all(groups.map(({ filter }) => Gem.countDocuments(filter)));
  const total = counts.reduce((sum, count) => sum + count, 0);

  const found: { gem: GemRecord; group: number }[] = [];
  for (let group = from?.group ?? 0; groups[group] && found.length < GEMS_PER_PAGE; group += side) {
    if (counts[group] === 0) continue;
    const { filter, field, way } = groups[group];
    const order = (way * side) as 1 | -1;
    const gems = await Gem.find(
      from?.group === group ? beside(groups[group], from, side) : filter,
    )
      .sort({ [field]: order, _id: order })
      .limit(GEMS_PER_PAGE - found.length)
      .lean();
    found.push(...gems.map((gem) => ({ gem, group })));
  }
  if (side === -1) found.reverse();
  const gems = await toPublicGems(found.map(({ gem }) => gem));
  if (found.length === 0) return { gems, total, first: 0, previous: null, next: null };

  const mark = (way: Cursor["way"], { gem, group }: (typeof found)[number]): Cursor => ({
    way,
    group,
    key: Number(gem[groups[group].field]),
    id: String(gem._id),
  });
  const start = mark("before", found[0]);
  const first =
    counts.slice(0, start.group).reduce((sum, count) => sum + count, 0) +
    (await Gem.countDocuments(beside(groups[start.group], start, -1))) +
    1;
  return {
    gems,
    total,
    first,
    previous: first > 1 ? start : null,
    next: first + found.length <= total ? mark("after", found.at(-1)!) : null,
  };
}

/**
 * Counts each value with every other filter in force but its own, so that a
 * second value of the same filter shows what it would add. One pass for all.
 */
async function countFacets(
  query: CatalogueQuery,
  conditions: Map<FilterKey, Filter>,
  reported: Filter,
): Promise<Facets> {
  const shared = (key: FilterKey) => key === "q" || key === "category";
  const others = (own: FilterKey) =>
    [...conditions].flatMap(([key, filter]) => (key === own || shared(key) ? [] : [filter]));
  const always = [...conditions].flatMap(([key, filter]) => (shared(key) ? [filter] : []));

  const parts: Record<string, PipelineStage.FacetPipelineStage[]> = {
    report: [{ $match: both(reported, ...others("report")) }, { $count: "count" }],
  };
  for (const key of listFilters) {
    parts[key] = [
      { $match: both(stated[key], ...others(key)) },
      { $group: { _id: `$${key}`, count: { $sum: 1 } } },
    ];
  }
  const [counted] = await Gem.aggregate<
    Record<ListFilter, { _id: string; count: number }[]> & { report: { count: number }[] }
  >([{ $match: both(PUBLISHED, ...always) }, { $facet: parts }]);

  const lists = Object.fromEntries(
    listFilters.map((key) => [key, options(key, counted[key], query.lists[key] ?? [])]),
  ) as Facets["lists"];
  return { lists, reports: counted.report[0]?.count ?? 0 };
}

/** Values with stones, and chosen ones without any, so they can be unticked. */
function options(
  key: ListFilter,
  counted: { _id: string; count: number }[],
  chosen: string[],
): FilterOption[] {
  // The owner may have written "Blue" and "blue". They are one choice.
  const found = new Map<string, FilterOption>();
  for (const { _id: label, count } of counted.sort((a, b) => b.count - a.count)) {
    const value = label.toLowerCase();
    const known = found.get(value);
    if (known) known.count += count;
    else found.set(value, { value, label, count });
  }
  for (const value of chosen) {
    const label = value.charAt(0).toUpperCase() + value.slice(1);
    if (!found.has(value)) found.set(value, { value, label, count: 0 });
  }
  const fixed = fixedOptions(key);
  if (!fixed) {
    return [...found.values()].sort((a, b) => a.label.localeCompare(b.label, "en"));
  }
  return fixed.flatMap(({ value, label }) => {
    const option = found.get(value);
    return option ? [{ ...option, label }] : [];
  });
}
