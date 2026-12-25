import { CURRENCY_KEY, parseCurrency } from "./currency";
import type { Currency } from "./money";
import { sitePages } from "./site";

export const GEMS_PER_PAGE = 24;
const MAX_PAGE = 10_000;

export const gemSorts = ["newest", "price-asc", "price-desc"] as const;
export type GemSort = (typeof gemSorts)[number];
export const gemSortLabels: Record<GemSort, string> = {
  newest: "Newest",
  "price-asc": "Price, low to high",
  "price-desc": "Price, high to low",
};

export type CatalogueQuery = {
  page: number;
  sort: GemSort;
  /** Only when the address itself names a currency. */
  currency: Currency | null;
};

type SearchParams = Record<string, string | string[] | undefined>;

/** Reads an address. Values that make no sense fall back to the default. */
export function parseCatalogueQuery(params: SearchParams): CatalogueQuery {
  const first = (key: string) => [params[key]].flat()[0];
  const page = /^[1-9]\d{0,4}$/.test(first("page") ?? "") ? Number(first("page")) : 1;
  return {
    page: Math.min(page, MAX_PAGE),
    sort: gemSorts.find((sort) => sort === first("sort")) ?? "newest",
    currency: parseCurrency(first(CURRENCY_KEY)),
  };
}

/** The address of a catalogue page, without needless defaults. */
export function catalogueHref({ page, sort, currency }: CatalogueQuery): string {
  const params = new URLSearchParams();
  if (sort !== "newest") params.set("sort", sort);
  if (currency) params.set(CURRENCY_KEY, currency);
  if (page > 1) params.set("page", String(page));
  const text = params.toString();
  return sitePages.gems.href + (text && `?${text}`);
}

export const gemHref = (slug: string) => `${sitePages.gems.href}/${slug}`;
