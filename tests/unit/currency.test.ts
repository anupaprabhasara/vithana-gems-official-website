import { expect, test } from "vitest";
import { resolveCurrency, switchCurrency } from "@/lib/currency";

test("an address wins over the saved choice, and that over the default", () => {
  expect(resolveCurrency("LKR", "USD", "USD")).toBe("LKR");
  expect(resolveCurrency(undefined, "LKR", "USD")).toBe("LKR");
  expect(resolveCurrency(undefined, undefined, "LKR")).toBe("LKR");
  for (const invalid of ["lkr", "EUR", "", ["LKR"], null]) {
    expect(resolveCurrency(invalid, invalid, "USD")).toBe("USD");
  }
});

test("changing currency clears amounts and the place in the list, and keeps other filters", () => {
  expect(
    switchCurrency("?colour=Blue&colour=Pink&minPrice=100&maxPrice=900&sort=price-asc&after=0-1-a&before=0-2-b", "LKR"),
  ).toEqual({ search: "?colour=Blue&colour=Pink&sort=price-asc", clearedLimits: true });
  expect(switchCurrency("?currency=USD&q=star", "LKR")).toEqual({
    search: "?currency=LKR&q=star",
    clearedLimits: false,
  });
  expect(switchCurrency("", "LKR")).toEqual({ search: "", clearedLimits: false });
});
