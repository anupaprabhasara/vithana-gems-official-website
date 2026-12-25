import { expect, test } from "vitest";
import {
  appliedFilters,
  catalogueHref,
  categoryHref,
  listFilters,
  parseCatalogueQuery,
  withoutFilters,
  type Facets,
} from "@/lib/catalogue";

const read = (search: string) => {
  const params = new URLSearchParams(search);
  return parseCatalogueQuery(
    Object.fromEntries([...params.keys()].map((key) => [key, params.getAll(key)])),
  );
};
const rewrite = (search: string) => catalogueHref(read(search), "USD");
const id = "de3000030000000000000001";

test("an address keeps every choice, in one spelling and without defaults", () => {
  expect(rewrite("")).toBe("/gems");
  expect(rewrite("sort=newest&minPrice=&maxPrice=&minCarat=&q=")).toBe("/gems");
  const full =
    "/gems?q=blue+stone&category=demo-garnets&type=sapphire&colour=blue&colour=grey+blue" +
    "&treatment=heated&stock=available&report=yes&minPrice=100&maxPrice=900.50" +
    "&minCarat=1.00&maxCarat=2.505&sort=carat-desc&currency=LKR";
  expect(rewrite(full.slice(6))).toBe(full);
  expect(rewrite("colour=Blue&colour=%20BLUE%20&colour=")).toBe("/gems?colour=blue");
  expect(categoryHref("demo-garnets")).toBe(rewrite("category=demo-garnets"));
});

test("the best match is the usual order of a search, and of nothing else", () => {
  expect(read("q=ruby").sort).toBe("relevance");
  expect(rewrite("q=ruby&sort=relevance")).toBe("/gems?q=ruby");
  expect(rewrite("q=ruby&sort=newest")).toBe("/gems?q=ruby&sort=newest");
  expect(read("sort=relevance").sort).toBe("newest");
});

test("amounts and places in a price order name their currency", () => {
  expect(rewrite("minPrice=1,250")).toBe("/gems?minPrice=1250&currency=USD");
  expect(rewrite(`sort=price-asc&after=0-85000-${id}`)).toBe(
    `/gems?sort=price-asc&currency=USD&after=0-85000-${id}`,
  );
  expect(rewrite(`after=0-85000-${id}`)).toBe(`/gems?after=0-85000-${id}`);
  expect(rewrite("sort=price-asc")).toBe("/gems?sort=price-asc");
});

test("limits in the wrong order are exchanged", () => {
  expect(read("minPrice=900&maxPrice=100")).toMatchObject({ minPrice: 10_000, maxPrice: 90_000 });
  expect(read("minCarat=2&maxCarat=1.5")).toMatchObject({ minCarat: 1500, maxCarat: 2000 });
});

test("values that make no sense are left out", () => {
  const nothing = read("");
  for (const wrong of [
    "minPrice=abc&maxPrice=-5",
    "minPrice=1e3&maxPrice=Infinity",
    "minPrice=0&minCarat=0",
    "maxPrice=99999999999999999999999",
    "minCarat=1.2345&maxCarat=NaN",
    "sort=priceUsdMinor&currency=EUR&report=1&page=2",
    "stock=draft&treatment=$ne&classification=unknown&colour=%00&shape=%20",
    `colour=${"a".repeat(81)}`,
    "after=0-1-x",
    `after=-1-1-${id}`,
    `before=0-9999999999999999-${id}`,
    "category=Blue&q=%20%20",
    "category=a--b",
    "__proto__=1&constructor=2",
  ]) {
    expect(read(wrong), wrong).toEqual(nothing);
  }
  expect(parseCatalogueQuery({ "minPrice[$gt]": "1", "stock[$ne]": "sold" })).toEqual(nothing);
  expect(read("q=" + "a".repeat(500)).q).toHaveLength(100);
  const many = Array.from({ length: 60 }, (_, index) => `colour=c${index}`).join("&");
  expect(read(many).lists.colour).toHaveLength(20);
});

test("each applied filter can be removed alone, or all of them together", () => {
  const facets: Facets = {
    lists: Object.fromEntries(listFilters.map((key) => [key, []])) as never,
    reports: 0,
  };
  facets.lists.colour = [{ value: "blue", label: "Blue", count: 3 }];
  const query = read(
    `q=stone&category=demo-garnets&colour=blue&colour=pink&minPrice=5&sort=price-asc&currency=USD&after=0-1-${id}`,
  );
  const applied = appliedFilters(query, facets, "USD").map(({ label, without }) => [
    label,
    catalogueHref(without, "USD"),
  ]);
  const start = "/gems?q=stone&category=demo-garnets";
  const end = "&sort=price-asc&currency=USD";
  expect(applied).toEqual([
    ["Search: stone", `/gems?category=demo-garnets&colour=blue&colour=pink&minPrice=5${end}`],
    ["From USD 5.00", `${start}&colour=blue&colour=pink${end}`],
    ["Colour: Blue", `${start}&colour=pink&minPrice=5${end}`],
    ["Colour: pink", `${start}&colour=blue&minPrice=5${end}`],
  ]);
  expect(catalogueHref(withoutFilters(query), "USD")).toBe(`/gems?category=demo-garnets${end}`);
});
