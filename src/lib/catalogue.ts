import { CURRENCY_KEY, parseCurrency } from "./currency";
import type { Currency } from "./money";
import { sitePages } from "./site";

export const GEMS_PER_PAGE = 24;
const MAX_PAGE = 10_000;
/** As in `slugSchema`, without bringing its library to the browser. */
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const gemSorts = ["newest", "price-asc", "price-desc"] as const;
export type GemSort = (typeof gemSorts)[number];
export const gemSortLabels: Record<GemSort, string> = {
  newest: "Newest",
  "price-asc": "Price, low to high",
  "price-desc": "Price, high to low",
};

export type CatalogueQuery = {
  /** The web address of a category. It may not exist (any more). */
  category: string | null;
  page: number;
  sort: GemSort;
  /** Only when the address itself names a currency. */
  currency: Currency | null;
};

type SearchParams = Record<string, string | string[] | undefined>;

/** Reads an address. Values that make no sense fall back to the default. */
export function parseCatalogueQuery(params: SearchParams): CatalogueQuery {
  const first = (key: string) => [params[key]].flat()[0];
  const category = first("category") ?? "";
  const page = /^[1-9]\d{0,4}$/.test(first("page") ?? "") ? Number(first("page")) : 1;
  return {
    category: category.length <= 120 && SLUG.test(category) ? category : null,
    page: Math.min(page, MAX_PAGE),
    sort: gemSorts.find((sort) => sort === first("sort")) ?? "newest",
    currency: parseCurrency(first(CURRENCY_KEY)),
  };
}

/** The address of a catalogue page, without needless defaults. */
export function catalogueHref({ category, page, sort, currency }: CatalogueQuery): string {
  const params = new URLSearchParams();
  if (category) params.set("category", category);
  if (sort !== "newest") params.set("sort", sort);
  if (currency) params.set(CURRENCY_KEY, currency);
  if (page > 1) params.set("page", String(page));
  const text = params.toString();
  return sitePages.gems.href + (text && `?${text}`);
}

export const categoryHref = (category: string) =>
  catalogueHref({ category, page: 1, sort: "newest", currency: null });

export const gemHref = (slug: string) => `${sitePages.gems.href}/${slug}`;
