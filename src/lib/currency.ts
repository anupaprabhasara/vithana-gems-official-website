import { currencies, type Currency } from "./money";

/** Both the ?currency= choice in an address and the visitor's saved choice. */
export const CURRENCY_KEY = "currency";

/** Address values that mean something in one currency only. */
const amountKeys = ["minPrice", "maxPrice"];
/** Where a page of the catalogue starts. */
const placeKeys = ["after", "before"];

/** Only the exact codes count. Anything else is as good as no choice. */
export function parseCurrency(value: unknown): Currency | null {
  return currencies.find((code) => code === value) ?? null;
}

/** An explicit address, then the saved choice, then the store default. */
export function resolveCurrency(
  explicit: unknown,
  saved: unknown,
  storeDefault: Currency,
): Currency {
  return parseCurrency(explicit) ?? parseCurrency(saved) ?? storeDefault;
}

/**
 * The address to show after changing currency. Price limits belong to the old
 * currency and a place in the list to the old order, so both go; every other
 * filter stays. An explicit choice in the address follows the new one.
 */
export function switchCurrency(
  search: string,
  currency: Currency,
): { search: string; clearedLimits: boolean } {
  const params = new URLSearchParams(search);
  const clearedLimits = amountKeys.some((key) => params.get(key));
  for (const key of [...amountKeys, ...placeKeys]) params.delete(key);
  if (params.has(CURRENCY_KEY)) params.set(CURRENCY_KEY, currency);
  const text = params.toString();
  return { search: text && `?${text}`, clearedLimits };
}
