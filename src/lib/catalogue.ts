import { CURRENCY_KEY, parseCurrency } from "./currency";
import { parseDecimal } from "./decimal";
import {
  classificationLabels,
  classifications,
  formatCarats,
  formatMeasure,
  MEASURE_PLACES,
  stockLabels,
  stockStates,
  transparencies,
  transparencyLabels,
  treatmentLabels,
  treatments,
} from "./gem";
import { formatMoney, moneyText, parseTypedMoney, type Currency } from "./money";
import { sitePages } from "./site";

export const GEMS_PER_PAGE = 24;
export const MAX_SEARCH = 100;
const MAX_CHOICES = 20;
const MAX_TEXT = 80;
/** The latest moment a Date can hold, and more than any price. */
const MAX_CURSOR_KEY = 8.64e15;
/** As in `slugSchema`, without bringing its library to the browser. */
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const gemSorts = [
  "relevance",
  "newest",
  "price-asc",
  "price-desc",
  "carat-asc",
  "carat-desc",
] as const;
export type GemSort = (typeof gemSorts)[number];
export const gemSortLabels: Record<GemSort, string> = {
  relevance: "Best match",
  newest: "Newest",
  "price-asc": "Price, low to high",
  "price-desc": "Price, high to low",
  "carat-asc": "Weight, low to high",
  "carat-desc": "Weight, high to low",
};

/** Filters on words that the owner types freely. Letter case does not matter. */
export const textFilters = ["type", "colour", "shape", "cut", "clarity", "origin"] as const;
/** Filters with a fixed set of values. */
const choices = {
  transparency: { values: transparencies, labels: transparencyLabels },
  treatment: { values: treatments, labels: treatmentLabels },
  classification: { values: classifications, labels: classificationLabels },
  stock: { values: stockStates, labels: stockLabels },
} as const;
type ChoiceFilter = keyof typeof choices;
export const choiceFilters = Object.keys(choices) as ChoiceFilter[];
export type ListFilter = (typeof textFilters)[number] | ChoiceFilter;
export const listFilters: readonly ListFilter[] = [...textFilters, ...choiceFilters];

export const filterTitles: Record<ListFilter, string> = {
  type: "Type",
  colour: "Colour",
  shape: "Shape",
  cut: "Cut",
  clarity: "Clarity",
  origin: "Origin",
  transparency: "Transparency",
  treatment: "Treatment",
  classification: "Natural or synthetic",
  stock: "Availability",
};

/** Fixed values with their labels, or null for words typed by the owner. */
export function fixedOptions(key: ListFilter): { value: string; label: string }[] | null {
  if (!(key in choices)) return null;
  const { values, labels } = choices[key as ChoiceFilter];
  return values.map((value) => ({ value, label: (labels as Record<string, string>)[value] }));
}

/**
 * The first or last stone of a page: the group of the order it is in, the value
 * it is sorted by, and its id, which keeps equal values apart.
 */
export type Cursor = { way: "after" | "before"; group: number; key: number; id: string };

export type CatalogueQuery = {
  q: string | null;
  /** The web address of a category. It may not exist (any more). */
  category: string | null;
  /** Chosen values, in lower case. Any one of them may match. */
  lists: Partial<Record<ListFilter, string[]>>;
  /** Only stones with a laboratory report. */
  report: boolean;
  /** Minor units of the currency in force. */
  minPrice: number | null;
  maxPrice: number | null;
  /** Thousandths of a carat. */
  minCarat: number | null;
  maxCarat: number | null;
  sort: GemSort;
  /** Only when the address itself names a currency. */
  currency: Currency | null;
  cursor: Cursor | null;
};

type SearchParams = Record<string, string | string[] | undefined>;

const tidy = (text: string) => text.trim().replace(/\s+/g, " ");
const defaultSort = (q: string | null): GemSort => (q ? "relevance" : "newest");

/** Reads an address. Values that make no sense are left out. */
export function parseCatalogueQuery(params: SearchParams): CatalogueQuery {
  const all = (key: string) => [params[key]].flat().filter((value) => value !== undefined);
  const first = (key: string) => all(key)[0] ?? "";
  const category = first("category");
  const q = tidy(first("q").slice(0, MAX_SEARCH)) || null;
  const sort = gemSorts.find((item) => item === first("sort"));

  const lists: CatalogueQuery["lists"] = {};
  for (const key of listFilters) {
    const fixed = fixedOptions(key)?.map(({ value }) => value);
    const values = all(key)
      .map((value) => tidy(value).toLowerCase())
      .filter((value) =>
        fixed
          ? fixed.includes(value)
          : value !== "" && value.length <= MAX_TEXT && !/\p{Cc}/u.test(value),
      );
    if (values.length) lists[key] = [...new Set(values)].slice(0, MAX_CHOICES);
  }

  const [minPrice, maxPrice] = range(first("minPrice"), first("maxPrice"), parseTypedMoney);
  const [minCarat, maxCarat] = range(first("minCarat"), first("maxCarat"), (text) =>
    parseDecimal(text, MEASURE_PLACES),
  );
  return {
    q,
    category: category.length <= 120 && SLUG.test(category) ? category : null,
    lists,
    report: first("report") === "yes",
    minPrice,
    maxPrice,
    minCarat,
    maxCarat,
    sort: sort && (sort !== "relevance" || q) ? sort : defaultSort(q),
    currency: parseCurrency(first(CURRENCY_KEY)),
    cursor: parseCursor("after", first("after")) ?? parseCursor("before", first("before")),
  };
}

/** Limits in the wrong order are exchanged: nothing else can have been meant. */
function range(
  from: string,
  to: string,
  parse: (text: string) => number | null,
): [number | null, number | null] {
  const [low, high] = [from, to].map((text) => parse(text.trim()));
  return low !== null && high !== null && low > high ? [high, low] : [low, high];
}

function parseCursor(way: Cursor["way"], text: string): Cursor | null {
  const match = /^(\d)-(\d{1,16})-([0-9a-f]{24})$/.exec(text);
  if (!match || Number(match[2]) > MAX_CURSOR_KEY) return null;
  return { way, group: Number(match[1]), key: Number(match[2]), id: match[3] };
}

const byPrice = (sort: GemSort) => sort === "price-asc" || sort === "price-desc";

/** The results or their order depend on the currency. */
export const dependsOnCurrency = ({ sort, minPrice, maxPrice }: CatalogueQuery) =>
  byPrice(sort) || minPrice !== null || maxPrice !== null;

/**
 * The address of a catalogue page, without needless defaults. Amounts mean
 * something in one currency only, so an address with amounts names `shown`,
 * the currency in force.
 */
export function catalogueHref(query: CatalogueQuery, shown: Currency): string {
  const { q, category, lists, report, sort, cursor } = query;
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (category) params.set("category", category);
  for (const key of listFilters) {
    for (const value of lists[key] ?? []) params.append(key, value);
  }
  if (report) params.set("report", "yes");
  for (const key of ["minPrice", "maxPrice"] as const) {
    if (query[key] !== null) params.set(key, moneyText(query[key]).replace(/\.00$/, ""));
  }
  for (const key of ["minCarat", "maxCarat"] as const) {
    if (query[key] !== null) params.set(key, formatMeasure(query[key]));
  }
  if (sort !== defaultSort(q)) params.set("sort", sort);
  const hasAmounts =
    query.minPrice !== null || query.maxPrice !== null || (cursor !== null && byPrice(sort));
  const currency = query.currency ?? (hasAmounts ? shown : null);
  if (currency) params.set(CURRENCY_KEY, currency);
  if (cursor) params.set(cursor.way, `${cursor.group}-${cursor.key}-${cursor.id}`);
  const text = params.toString();
  return sitePages.gems.href + (text && `?${text}`);
}

export const categoryHref = (category: string) =>
  `${sitePages.gems.href}?${new URLSearchParams({ category })}`;

/**
 * Whether a list may appear in search engines: the whole catalogue or one
 * category, from its first page. Every filter, order and later page is left out.
 */
export const isListable = (query: CatalogueQuery) =>
  catalogueHref({ ...query, category: null, currency: null }, "USD") === sitePages.gems.href;

export const gemHref = (slug: string) => `${sitePages.gems.href}/${slug}`;

/** Opens the stone's page with the quotation form already open. */
export const QUOTATION_KEY = "request";
export const quotationHref = (slug: string) => `${gemHref(slug)}?${QUOTATION_KEY}=quotation`;

/** What can be taken away from a query on its own. */
export type FilterKey = "q" | "category" | "price" | "carats" | "report" | ListFilter;

/** The same query without one filter, from its first page. */
export function withoutFilter(query: CatalogueQuery, key: FilterKey): CatalogueQuery {
  const rest = { ...query, cursor: null };
  switch (key) {
    case "q":
      return { ...rest, q: null, sort: query.sort === "relevance" ? "newest" : query.sort };
    case "category":
      return { ...rest, category: null };
    case "price":
      return { ...rest, minPrice: null, maxPrice: null };
    case "carats":
      return { ...rest, minCarat: null, maxCarat: null };
    case "report":
      return { ...rest, report: false };
    default:
      return { ...rest, lists: { ...query.lists, [key]: undefined } };
  }
}

/** The same query without the search and every filter. Category and order stay. */
export const withoutFilters = (query: CatalogueQuery): CatalogueQuery => ({
  ...withoutFilter(query, "q"),
  lists: {},
  report: false,
  minPrice: null,
  maxPrice: null,
  minCarat: null,
  maxCarat: null,
});

export type FilterOption = { value: string; label: string; count: number };
export type Facets = {
  lists: Record<ListFilter, FilterOption[]>;
  /** Stones with a laboratory report. */
  reports: number;
};

export type AppliedFilter = {
  key: FilterKey;
  label: string;
  /** What is left once this is removed. */
  without: CatalogueQuery;
};

/** The search and each filter in force, one by one. The category is not among them. */
export function appliedFilters(
  query: CatalogueQuery,
  facets: Facets,
  currency: Currency,
): AppliedFilter[] {
  const { q, lists, report, minPrice, maxPrice, minCarat, maxCarat } = query;
  const applied: AppliedFilter[] = [];
  const add = (key: FilterKey, label: string, without = withoutFilter(query, key)) =>
    applied.push({ key, label, without });

  if (q) add("q", `Search: ${q}`);
  if (minPrice !== null || maxPrice !== null) {
    add("price", rangeLabel(minPrice, maxPrice, (minor) => formatMoney(minor, currency)));
  }
  if (minCarat !== null || maxCarat !== null) {
    add("carats", rangeLabel(minCarat, maxCarat, formatCarats));
  }
  for (const key of listFilters) {
    const chosen = lists[key] ?? [];
    for (const value of chosen) {
      const label = facets.lists[key].find((option) => option.value === value)?.label ?? value;
      const others = chosen.filter((item) => item !== value);
      add(key, `${filterTitles[key]}: ${label}`, {
        ...query,
        cursor: null,
        lists: { ...lists, [key]: others.length ? others : undefined },
      });
    }
  }
  if (report) add("report", "With a laboratory report");
  return applied;
}

function rangeLabel(from: number | null, to: number | null, format: (units: number) => string) {
  if (from === null) return `Up to ${format(to!)}`;
  return to === null ? `From ${format(from)}` : `${format(from)} to ${format(to)}`;
}
