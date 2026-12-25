import { expect, test } from "vitest";
import { catalogueHref, parseCatalogueQuery } from "@/lib/catalogue";
import { resolveCurrency, switchCurrency } from "@/lib/currency";

test("an address wins over the saved choice, and that over the default", () => {
  expect(resolveCurrency("LKR", "USD", "USD")).toBe("LKR");
  expect(resolveCurrency(undefined, "LKR", "USD")).toBe("LKR");
  expect(resolveCurrency(undefined, undefined, "LKR")).toBe("LKR");
  for (const invalid of ["lkr", "EUR", "", ["LKR"], null]) {
    expect(resolveCurrency(invalid, invalid, "USD")).toBe("USD");
  }
});

test("changing currency clears amounts and the page, and keeps other filters", () => {
  expect(
    switchCurrency("?colour=Blue&colour=Pink&minPrice=100&maxPrice=900&sort=price-asc&page=2", "LKR"),
  ).toEqual({ search: "?colour=Blue&colour=Pink&sort=price-asc", clearedLimits: true });
  expect(switchCurrency("?currency=USD&q=star", "LKR")).toEqual({
    search: "?currency=LKR&q=star",
    clearedLimits: false,
  });
  expect(switchCurrency("", "LKR")).toEqual({ search: "", clearedLimits: false });
});

test("catalogue addresses are read safely and written without defaults", () => {
  const first = { category: null, page: 1, sort: "newest", currency: null };
  expect(parseCatalogueQuery({})).toEqual(first);
  expect(
    parseCatalogueQuery({ page: "-1", sort: "priceUsdMinor", currency: "EUR" }),
  ).toEqual(first);
  for (const page of ["0", "1.5", "1e3", "999999", " 2"]) {
    expect(parseCatalogueQuery({ page }).page, page).toBe(1);
  }
  const query = parseCatalogueQuery({ page: ["2", "3"], sort: "price-desc", currency: "LKR" });
  expect(query).toEqual({ category: null, page: 2, sort: "price-desc", currency: "LKR" });
  expect(catalogueHref(query)).toBe("/gems?sort=price-desc&currency=LKR&page=2");
  expect(catalogueHref(parseCatalogueQuery({}))).toBe("/gems");

  const { category } = parseCatalogueQuery({ category: "blue-sapphires" });
  expect(catalogueHref({ ...query, category })).toBe(
    "/gems?category=blue-sapphires&sort=price-desc&currency=LKR&page=2",
  );
  for (const wrong of ["", "Blue", "a b", "$ne", "a--b", "a".repeat(121)]) {
    expect(parseCatalogueQuery({ category: wrong }).category, wrong).toBeNull();
  }
});
