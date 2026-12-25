import { beforeEach, expect, test, vi } from "vitest";
import { Category } from "@/server/models/category";
import { Gem } from "@/server/models/gem";
import { resetDatabase, seedDemoCatalogue } from "../../scripts/fixtures";
import { edit, everything, hideSoldPrices, pages, references, search } from "../setup/catalogue";
import { setUpTestDatabase } from "../setup/database";

vi.mock("@/server/admin/access", () => ({ requireAdmin: async () => {} }));

setUpTestDatabase();
beforeEach(async () => {
  await resetDatabase();
  await seedDemoCatalogue();
});

test("equal prices and weights keep one order over every page and back", async () => {
  await Gem.updateMany({}, { priceUsdMinor: 50_000 });
  await Gem.updateMany({ stock: "available" }, { caratMilli: 1000 });
  for (const sort of ["price-asc", "price-desc", "carat-desc", "newest"] as const) {
    const [first, second, ...none] = await pages({ sort });
    expect(none).toEqual([]);
    expect(new Set([...references(first), ...references(second)]).size, sort).toBe(30);
    expect(second).toMatchObject({ first: 25, next: null });
    const back = await search({ sort }, "USD", second.previous);
    expect(references(back), sort).toEqual(references(first));
    expect(back).toMatchObject({ first: 1, previous: null, next: first.next });
  }
});

test("a new listing neither repeats nor hides a stone on the next page", async () => {
  const first = await search();
  await Gem.updateOne({ reference: "VG-006" }, { publication: "published", publishedAt: new Date() });
  const second = await search({}, "USD", first.next);
  expect(second).toMatchObject({ first: 26, total: 31 });
  expect(references(second)).toHaveLength(6);
  expect(references(first).filter((item) => references(second).includes(item))).toEqual([]);
});

test("a cursor from elsewhere is harmless", async () => {
  const id = "de3000030000000000000001";
  const at = (group: number, key: number) => ({ way: "after", group, key, id }) as const;
  expect((await search({}, "USD", at(9, 1))).first).toBe(1);
  expect((await search({}, "USD", at(0, 8.64e15))).first).toBe(1);
  expect(await search({}, "USD", at(0, 0))).toMatchObject({ gems: [], total: 30, next: null });
});

test("a full ID finds its stone alone, and never a hidden one", async () => {
  for (const q of ["VG-001", " vg-001 "]) expect(references(await search({ q }))).toEqual(["VG-001"]);
  for (const q of ["VG-0", "VG", "VG-006", "VG-007", "Hidden Draft", "demo archived"]) {
    const { total, facets } = await search({ q });
    expect(total, q).toBe(0);
    expect(Object.values(facets.lists).flat(), q).toEqual([]);
  }
});

test("a search ranks names by how well they match, then the category", async () => {
  const names = {
    "VG-008": "Old Star of Ceylon",
    "VG-009": "Star, Old and Blue",
    "VG-010": "Étoile Stone",
    "VG-011": "Old Star",
  };
  for (const [reference, name] of Object.entries(names)) await edit(reference, { name });
  await Category.updateOne({ slug: "demo-moonstones" }, { name: "Star Moonstones" });
  await edit("VG-029", { name: "Old Grey Stone" });

  // Within a rank, the newest first.
  const ranked = ["VG-011", "VG-008", "VG-009", "VG-029"];
  for (const q of ["old star", "  OLD   star ", "old-star", "(old) *star*"]) {
    expect(references(await search({ q })), q).toEqual(ranked);
  }
  expect(references(await search({ q: "etoile" }))).toEqual(["VG-010"]);
  expect(references(await search({ q: "ÉTOILE" }))).toEqual(["VG-010"]);
  // A word counts from its start.
  expect((await search({ q: "tar" })).total).toBe(0);
  // Another order may be chosen, for the same stones.
  const cheapest = await search({ q: "old star", sort: "price-asc" });
  expect(references(cheapest).toSorted()).toEqual(ranked.toSorted());
});

test("special characters are ordinary text", async () => {
  await edit("VG-001", { colour: "Blue (vivid) $1.00+" });
  for (const q of ["***", "$", ".*", "[", "\\", "' OR 1=1", "{$gt:1}", "නිල්"]) {
    expect((await search({ q })).total, q).toBe(0);
  }
  expect(references(await search({ colour: "blue (vivid) $1.00+" }))).toEqual(["VG-001"]);
  expect((await search({ colour: ".*" })).total).toBe(0);
});

test("choices of one filter add up, and different filters narrow each other", async () => {
  await edit("VG-009", { colour: "BLUE" });
  const both = await search({ colour: ["blue", "pink"], type: "Sapphire" });
  expect(references(both).toSorted()).toEqual(["VG-001", "VG-002", "VG-008", "VG-009"]);
  // Other colours still show what they would add. Spellings are one choice.
  expect(both.facets.lists.colour).toContainEqual({ value: "blue", label: "Blue", count: 4 });
  expect(both.facets.lists.colour).toContainEqual({ value: "teal", label: "Teal", count: 1 });
  expect(both.facets.lists.shape.map(({ value }) => value)).toEqual(["cushion", "oval"]);

  const weights = await search({ minCarat: "1.52", maxCarat: "1.61" });
  expect(references(weights).toSorted()).toEqual(["VG-001", "VG-002", "VG-021"]);
  expect((await search({ report: "yes" })).total).toBe((await search()).facets.reports);
  await Gem.updateOne({ reference: "VG-001" }, { reportAsset: null });
  expect(references(await search({ report: "yes" }))).not.toContain("VG-001");
});

test("every count is the number of stones that the filter finds", async () => {
  const { facets } = await search({ minCarat: "1" });
  for (const [key, options] of Object.entries(facets.lists)) {
    for (const { value, count } of options) {
      expect((await search({ minCarat: "1", [key]: value })).total, `${key} ${value}`).toBe(count);
    }
  }
});

test("claims without evidence are neither found nor counted", async () => {
  // VG-002 claims an origin, no treatment and natural, all without evidence.
  const { facets } = await search();
  expect(facets.lists.origin).toEqual([{ value: "demo origin", label: "Demo origin", count: 1 }]);
  expect(facets.lists.treatment.map(({ value }) => value)).toEqual(["heated"]);
  expect(facets.lists.classification).toEqual([
    { value: "natural", label: "Natural", count: 1 },
    { value: "synthetic", label: "Synthetic", count: 1 },
  ]);
  for (const [key, value] of [["origin", "unproven demo origin"], ["treatment", "none"]]) {
    expect((await search({ [key]: value })).total, key).toBe(0);
  }
  expect(references(await search({ classification: "natural" }))).toEqual(["VG-001"]);
});

test("price limits belong to the chosen currency and include both ends", async () => {
  const limits = { minPrice: "850", maxPrice: "850.00" };
  expect(references(await search(limits)).toSorted()).toEqual(["VG-001", "VG-002"]);
  expect((await search(limits, "LKR")).total).toBe(0);
  expect((await search({ minPrice: "265,000", maxPrice: "265000" }, "LKR")).total).toBe(2);
  // Not something the forms allow. Such a stone is in no price range.
  await Gem.updateOne({ reference: "VG-001" }, { priceUsdMinor: null });
  expect(references(await search(limits))).toEqual(["VG-002"]);
  expect((await everything("price-desc", "USD")).at(-1)!.reference).toBe("VG-001");
});

test("a hidden sold price cannot be found by limits, counts or cursors", async () => {
  const limits = { minPrice: "99.99", maxPrice: "99.99" };
  expect(references(await search(limits))).toEqual(["VG-005"]);
  await hideSoldPrices();
  const { total, facets, removals } = await search(limits);
  expect(total).toBe(0);
  expect(Object.values(facets.lists).flat().reduce((sum, { count }) => sum + count, 0)).toBe(0);
  expect(removals).toEqual([{ key: "price", count: 30 }]);
  // The rest of the catalogue still offers it.
  expect((await search()).facets.lists.stock).toContainEqual({
    value: "sold",
    label: "Sold",
    count: 1,
  });
  expect(references(await search({ stock: "sold" }))).toEqual(["VG-005"]);
  for (const sort of ["price-asc", "price-desc"]) {
    const result = await search({ stock: "sold", sort });
    expect(JSON.stringify(result)).not.toMatch(/9999|3100050/);
    const [, last] = await pages({ sort });
    const beforeIt = await search({ sort }, "USD", {
      way: "before",
      group: 1,
      key: Date.parse(last.gems.at(-1)!.publishedAt!),
      id: "de3000030000000000000005",
    });
    expect(references(beforeIt)).not.toContain("VG-005");
  }
});

test("without results, the filter in the way is named", async () => {
  const { total, removals } = await search({ colour: "blue", type: "garnet", report: "yes" });
  expect(total).toBe(0);
  expect(removals).toEqual([
    { key: "type", count: 2 },
    { key: "colour", count: 1 },
  ]);
  const chosen = await search({ colour: "ultraviolet" });
  expect(chosen.facets.lists.colour).toContainEqual({
    value: "ultraviolet",
    label: "Ultraviolet",
    count: 0,
  });
});
