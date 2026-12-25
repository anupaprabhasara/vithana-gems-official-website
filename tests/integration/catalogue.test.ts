import { beforeEach, expect, test, vi } from "vitest";
import type { GemSort } from "@/lib/catalogue";
import type { Currency } from "@/lib/money";
import {
  findPublicGem,
  findRenamedCategory,
  findSimilarGems,
  listPublicCategories,
  locatePublicGem,
} from "@/server/gems";
import { updateCategory } from "@/server/admin/categories";
import { Category } from "@/server/models/category";
import { Gem } from "@/server/models/gem";
import { resetDatabase, seedDemoCatalogue } from "../../scripts/fixtures";
import { edit, everything, hideSoldPrices, search } from "../setup/catalogue";
import { setUpTestDatabase } from "../setup/database";

vi.mock("@/server/admin/access", () => ({ requireAdmin: async () => {} }));

setUpTestDatabase();
beforeEach(async () => {
  await resetDatabase();
  await seedDemoCatalogue();
});

test("the catalogue holds 24 stones a page and each published stone once", async () => {
  const first = await search();
  expect(first).toMatchObject({ total: 30, first: 1, previous: null });
  expect(first.gems).toHaveLength(24);
  for (const sort of ["newest", "price-asc", "price-desc", "carat-asc", "carat-desc"] as const) {
    const references = (await everything(sort, "USD")).map((gem) => gem.reference);
    expect(new Set(references).size, sort).toBe(30);
    // A draft and an archived stone.
    expect(references).not.toContain("VG-006");
    expect(references).not.toContain("VG-007");
  }
});

test("price order follows the chosen currency, not the other price", async () => {
  await edit("VG-001", { priceUsd: "1.00", priceLkr: "9000000.00" });
  for (const currency of ["USD", "LKR"] as const) {
    const ascending = await everything("price-asc", currency);
    const amounts = ascending.map((gem) => gem.prices![currency]);
    expect(amounts).toEqual(amounts.toSorted((a, b) => a - b));
    expect(ascending.at(currency === "USD" ? 0 : -1)!.reference).toBe("VG-001");
    const descending = await everything("price-desc", currency);
    expect(descending.map((gem) => gem.reference)).toEqual(
      ascending.map((gem) => gem.reference).reverse(),
    );
  }
});

test("changing one price reaches the list and leaves the other alone", async () => {
  await edit("VG-001", { priceUsd: "900.01" });
  const gem = (await everything("newest", "LKR")).find(
    ({ reference }) => reference === "VG-001",
  )!;
  expect(gem.prices).toEqual({ USD: 90_001, LKR: 26_500_000 });
  expect(gem.cover?.alt).toBe("Stand-in 1 for Demo Blue Sapphire");
  expect(gem.category?.name).toBe("Demo Sapphires");
});

test("a hidden sold price is neither listed nor given away by the order", async () => {
  const sold = async (sort: GemSort) =>
    (await everything(sort, "USD")).findIndex((gem) => gem.stock === "sold");
  expect((await everything("price-asc", "USD"))[await sold("price-asc")].prices).toEqual({
    USD: 9999,
    LKR: 3_100_050,
  });

  await hideSoldPrices();
  for (const sort of ["price-asc", "price-desc"] as const) {
    const gems = await everything(sort, "USD");
    expect(new Set(gems.map((gem) => gem.reference)).size).toBe(30);
    expect(gems.at(-1)).toMatchObject({ reference: "VG-005", stock: "sold", prices: null });
  }
});

test("addresses lead to a listing, its new address or nothing", async () => {
  const old = "demo-blue-sapphire";
  expect(await locatePublicGem(old)).toEqual({ kind: "gem" });
  await edit("VG-001", { slug: "second-name" });
  await edit("VG-001", { slug: "third-name" });
  for (const slug of [old, "second-name"]) {
    const redirect = { kind: "redirect", slug: "third-name" };
    expect(await locatePublicGem(slug)).toEqual(redirect);
    expect(await findPublicGem(slug)).toEqual(redirect);
  }
  // Taking the first address back must not make a loop.
  await edit("VG-001", { slug: old });
  expect(await locatePublicGem(old)).toEqual({ kind: "gem" });
  expect(await locatePublicGem("third-name")).toEqual({ kind: "redirect", slug: old });

  for (const slug of ["demo-hidden-draft", "demo-archived", "missing", "Bad%20Slug", ""]) {
    expect(await locatePublicGem(slug), slug).toBeNull();
    expect(await findPublicGem(slug), slug).toBeNull();
  }
});

const publicGem = async (slug: string) => {
  const lookup = await findPublicGem(slug);
  if (lookup?.kind !== "gem") throw new Error("Missing fixture");
  return lookup.gem;
};
const similar = async (slug: string, currency: Currency = "USD") =>
  (await findSimilarGems(await publicGem(slug), currency)).map((gem) => gem.reference);

test("similar stones share the type, then the colour, then the nearest weight and price", async () => {
  // VG-002 and VG-008 are blue sapphires; VG-002 has the same weight and price.
  // The other sapphires follow by weight and price: VG-011 is teal, VG-010 yellow.
  expect(await similar("demo-blue-sapphire")).toEqual(["VG-002", "VG-008", "VG-011", "VG-010"]);
  // "blue" and "SAPPHIRE" are the same words.
  await edit("VG-001", { colour: "blue", type: "SAPPHIRE" });
  expect((await similar("demo-blue-sapphire")).slice(0, 2)).toEqual(["VG-002", "VG-008"]);
});

test("the nearest price is read in the chosen currency", async () => {
  await edit("VG-002", { priceLkr: "9000000" });
  expect((await similar("demo-blue-sapphire", "USD"))[0]).toBe("VG-002");
  expect((await similar("demo-blue-sapphire", "LKR"))[0]).toBe("VG-008");
});

test("only other available published stones are offered, each once", async () => {
  for (const slug of ["demo-reserved", "demo-sold", "demo-unspecified"]) {
    const gem = await publicGem(slug);
    const gems = await findSimilarGems(gem, "USD");
    expect(gems, slug).toHaveLength(4);
    expect(new Set(gems.map((item) => item.reference)).size).toBe(4);
    expect(gems.every((item) => item.stock === "available")).toBe(true);
    expect(gems.map((item) => item.slug)).not.toContain(slug);
    // The same question has the same answer.
    expect(await findSimilarGems(gem, "USD")).toEqual(gems);
  }
  // Without a type or colour, the category decides.
  const garnets = await findSimilarGems(await publicGem("demo-unspecified"), "USD");
  expect(new Set(garnets.map((gem) => gem.category?.name))).toEqual(new Set(["Demo Garnets"]));

  await Gem.updateMany({ reference: { $ne: "VG-001" } }, { stock: "sold" });
  expect(await similar("demo-blue-sapphire")).toEqual([]);
});

test("a hidden sold price has no influence on what is similar", async () => {
  await edit("VG-005", { priceUsd: "95.01", carats: "1.00" });
  await hideSoldPrices();
  const before = await similar("demo-sold");
  await Gem.updateOne({ reference: "VG-005" }, { priceUsdMinor: 9_999_999 });
  expect(await similar("demo-sold")).toEqual(before);
  expect(JSON.stringify(await publicGem("demo-sold"))).not.toContain("9999999");
});

test("categories count published stones only, and empty or hidden ones are left out", async () => {
  const shown = async () =>
    (await listPublicCategories()).map(({ slug, gems }) => [slug, gems]);
  const all = await shown();
  expect(all.map(([slug]) => slug)).toEqual([
    "demo-sapphires",
    "demo-garnets",
    "demo-spinels",
    "demo-beryls",
    "demo-moonstones",
  ]);
  expect(all.reduce((sum, [, gems]) => sum + Number(gems), 0)).toBe(30);

  const [, garnets] = await listPublicCategories();
  await Category.updateOne({ slug: "demo-moonstones" }, { order: -1 });
  await Gem.updateMany({ category: garnets.id }, { publication: "draft" });
  await Category.updateOne({ slug: "demo-beryls" }, { active: false });
  expect((await shown()).map(([slug]) => slug)).toEqual([
    "demo-moonstones",
    "demo-sapphires",
    "demo-spinels",
  ]);
});

test("a category holds its own stones in every order", async () => {
  const [, garnets] = await listPublicCategories();
  await hideSoldPrices();
  for (const sort of ["newest", "price-asc", "price-desc"] as const) {
    const { gems, total, next } = await search({ sort }, "LKR", null, garnets.id);
    expect({ total, next }).toEqual({ total: garnets.gems, next: null });
    expect(gems).toHaveLength(garnets.gems);
    expect(new Set(gems.map((gem) => gem.category?.slug))).toEqual(new Set(["demo-garnets"]));
    if (sort !== "newest") expect(gems.at(-1)).toMatchObject({ stock: "sold", prices: null });
  }
});

test("an old category address leads to the new one", async () => {
  const [{ id, name }] = await listPublicCategories();
  const { revision } = (await Category.findById(id).lean())!;
  await updateCategory(id, revision, {
    name,
    slug: "demo-blue-stones",
    description: null,
    active: true,
    otherProducts: false,
  });
  expect(await findRenamedCategory("demo-sapphires")).toBe("demo-blue-stones");
  expect(await findRenamedCategory("never-used")).toBeNull();
});
