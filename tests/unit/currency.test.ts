import { expect, test } from "vitest";
import { parseCurrency, switchCurrency } from "@/lib/currency";

// Which choice wins is tested in a browser: "a shared address sets the currency".
test("only the exact codes are a choice", () => {
  expect(parseCurrency("LKR")).toBe("LKR");
  expect(parseCurrency("USD")).toBe("USD");
  for (const invalid of ["lkr", "EUR", "", ["LKR"], null, undefined]) {
    expect(parseCurrency(invalid)).toBeNull();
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
