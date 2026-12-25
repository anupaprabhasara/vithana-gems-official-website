import { beforeEach, expect, test, vi } from "vitest";
import type { GemSort } from "@/lib/catalogue";
import { defaultStoreSettings } from "@/lib/settings";
import type { Currency } from "@/lib/money";
import { updateGem } from "@/server/admin/gems";
import {
  findAvailableGems,
  findPublicGem,
  findRenamedCategory,
  listPublicCategories,
  listPublicGems,
  locatePublicGem,
} from "@/server/gems";
import { updateCategory } from "@/server/admin/categories";
import { Category } from "@/server/models/category";
import { Gem } from "@/server/models/gem";
import { StoreSettingsModel } from "@/server/models/store-settings";
import { resetDatabase, seedDemoCatalogue } from "../../scripts/fixtures";
import { setUpTestDatabase } from "../setup/database";

vi.mock("@/server/admin/access", () => ({ requireAdmin: async () => {} }));

setUpTestDatabase();
beforeEach(async () => {
  await resetDatabase();
  await seedDemoCatalogue();
});

const list = (sort: GemSort = "newest", currency: Currency = "USD", page = 1) =>
  listPublicGems({ sort, currency, page });
const everything = async (sort: GemSort, currency: Currency) => [
  ...(await list(sort, currency, 1)).gems,
  ...(await list(sort, currency, 2)).gems,
];
const edit = async (reference: string, input: unknown) => {
  const gem = (await Gem.findOne({ reference }).lean())!;
  return updateGem(String(gem._id), gem.revision, input);
};
const hideSoldPrices = () =>
  StoreSettingsModel.create({
    _id: "store",
    ...defaultStoreSettings,
    soldPriceDisplay: "hide",
  });

test("the catalogue holds 24 stones a page and each published stone once", async () => {
  const first = await list();
  expect(first).toMatchObject({ total: 30, pages: 2 });
  expect(first.gems).toHaveLength(24);
  for (const sort of ["newest", "price-asc", "price-desc"] as const) {
    const references = (await everything(sort, "USD")).map((gem) => gem.reference);
    expect(new Set(references).size, sort).toBe(30);
    // A draft and an archived stone.
    expect(references).not.toContain("VG-006");
    expect(references).not.toContain("VG-007");
  }
  expect((await list("newest", "USD", 3)).gems).toEqual([]);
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

test("only other available stones are offered, similar ones first", async () => {
  const lookup = await findPublicGem("demo-sold");
  if (lookup?.kind !== "gem") throw new Error("Missing fixture");
  const three = await findAvailableGems(lookup.gem, 3);
  expect(three.map((gem) => gem.category?.name)).toEqual(Array(3).fill("Demo Garnets"));
  const all = await findAvailableGems(lookup.gem, 50);
  expect(all).toHaveLength(28);
  expect(all.every((gem) => gem.stock === "available")).toBe(true);
  expect(new Set(all.map((gem) => gem.reference)).size).toBe(28);

  const without = await findAvailableGems({ slug: "demo-blue-sapphire", category: null }, 50);
  expect(without.map((gem) => gem.reference)).not.toContain("VG-001");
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
    const { gems, total, pages } = await listPublicGems({
      category: garnets.id,
      sort,
      currency: "LKR",
      page: 1,
    });
    expect({ total, pages }).toEqual({ total: garnets.gems, pages: 1 });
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
