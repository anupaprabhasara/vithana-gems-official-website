import { beforeEach, expect, test, vi } from "vitest";
import * as categories from "@/server/admin/categories";
import * as content from "@/server/admin/content";
import * as views from "@/server/admin/gem-views";
import * as gems from "@/server/admin/gems";
import type { GemListQuery } from "@/lib/gem-list";
import { withdrawAsset } from "@/server/admin/media";
import * as settings from "@/server/admin/settings";
import { findPublicGem } from "@/server/gems";
import { Asset } from "@/server/models/asset";
import { Category } from "@/server/models/category";
import { Gem } from "@/server/models/gem";
import { InventoryEvent } from "@/server/models/inventory-event";
import { Redirect } from "@/server/models/redirect";
import { InventoryError } from "@/server/operations";
import { resetDatabase, seedDemoCatalogue, seedDemoData } from "../../scripts/fixtures";
import { setUpTestDatabase } from "../setup/database";

const access = vi.hoisted(() => ({ allowed: true }));
vi.mock("@/server/admin/access", () => ({
  requireAdmin: async () => {
    if (!access.allowed) throw new Error("refused");
  },
}));

setUpTestDatabase();
beforeEach(async () => {
  access.allowed = true;
  await resetDatabase();
  await seedDemoData();
});

const load = async (reference: string) => (await Gem.findOne({ reference }).lean())!;
const edit = async (reference: string, input: unknown) => {
  const { _id, revision } = await load(reference);
  return gems.updateGem(String(_id), revision, input);
};
const publication = async (reference: string, to: "draft" | "published" | "archived") => {
  const { _id, revision } = await load(reference);
  return gems.setPublication(String(_id), revision, to);
};
const stock = async (reference: string, to: string, correction: unknown = null) => {
  const { _id, revision } = await load(reference);
  return gems.changeStock(String(_id), revision, { to, correction });
};
const refusal = async (work: Promise<unknown>) => {
  const error = await work.then(
    () => null,
    (reason: unknown) => reason,
  );
  if (!(error instanceof InventoryError)) throw error ?? new Error("Not refused");
  return { code: error.code, fields: error.problems.map(({ field }) => field) };
};
const history = async (reference: string) =>
  (await InventoryEvent.find({ gem: (await load(reference))._id }).sort({ _id: 1 }).lean()).map(
    ({ change, from, to, reason }) => [change, from, to, reason],
  );
const visible = async (slug: string) => {
  const found = await findPublicGem(slug);
  return found?.kind === "gem" ? found.gem : null;
};

const pure = new Set([
  "dropOldEvidence",
  "gemListFilter",
  "plannedProblems",
  "publicationProblems",
  "rangeProblem",
  "toSavedGem",
]);

test("every operation refuses an unauthorised caller", async () => {
  const { _id } = await load("VG-001");
  access.allowed = false;
  for (const operations of [gems, views, categories, content, settings]) {
    for (const [name, operation] of Object.entries(operations)) {
      // These only judge or reshape data that a guarded operation has read.
      if (pure.has(name)) continue;
      await expect(
        (operation as (id: string) => Promise<unknown>)(String(_id)),
        name,
      ).rejects.toThrow("refused");
    }
  }
});

test("a gem goes from draft to sale, and every protected change is recorded", async () => {
  const cover = String((await load("VG-001")).cover);
  const category = String((await load("VG-001")).category);
  await gems.createGem({ reference: "VG-200", slug: "cycle", name: "Cycle stone" });
  expect(await refusal(publication("VG-200", "published"))).toEqual({
    code: "invalid",
    fields: ["category", "cover", "priceUsd", "priceLkr"],
  });
  expect(await visible("cycle")).toBeNull();

  await edit("VG-200", { category, gallery: [cover], cover, priceUsd: "10", priceLkr: "3000.50" });
  expect(await visible("cycle")).toBeNull();
  const published = await publication("VG-200", "published");
  expect(published.publishedAt).toBeInstanceOf(Date);
  expect(await visible("cycle")).toMatchObject({ stock: "available", quotable: true });

  await stock("VG-200", "reserved");
  expect(await visible("cycle")).toMatchObject({
    stock: "reserved",
    quotable: false,
    prices: { USD: 1000, LKR: 300_050 },
  });
  await stock("VG-200", "available");
  expect(await visible("cycle")).toMatchObject({ quotable: true });
  await stock("VG-200", "reserved");
  await stock("VG-200", "sold");
  expect(await visible("cycle")).toMatchObject({ stock: "sold", quotable: false });

  expect(await history("VG-200")).toEqual([
    ["usd", null, "10.00", null],
    ["lkr", null, "3000.50", null],
    ["publication", "draft", "published", null],
    ["stock", "available", "reserved", null],
    ["stock", "reserved", "available", null],
    ["stock", "available", "reserved", null],
    ["stock", "reserved", "sold", null],
  ]);
  // The history is private.
  expect(JSON.stringify(await visible("cycle"))).not.toMatch(/history|reason|event/i);
});

test("a sale is undone only as a confirmed correction with a reason", async () => {
  expect(await refusal(stock("VG-005", "available"))).toEqual({ code: "invalid", fields: ["stock"] });
  for (const correction of [
    { reason: "Wrong stone", confirmed: false },
    { reason: " ", confirmed: true },
    { reason: "Wrong stone" },
  ]) {
    expect((await refusal(stock("VG-005", "available", correction))).fields).toContain("correction");
  }
  expect((await load("VG-005")).stock).toBe("sold");
  await stock("VG-005", "available", { reason: "Wrong stone", confirmed: true });
  expect(await visible("demo-sold")).toMatchObject({ quotable: true });
  expect(await history("VG-005")).toEqual([["stock", "sold", "available", "Wrong stone"]]);
  expect(await refusal(stock("VG-005", "available"))).toEqual({ code: "invalid", fields: ["stock"] });
});

test("only a sale can be corrected, so no other change is recorded as one", async () => {
  const correction = { reason: "Wrong stone", confirmed: true };
  for (const [reference, to] of [["VG-001", "sold"], ["VG-004", "available"]] as const) {
    const before = await load(reference);
    expect((await refusal(stock(reference, to, correction))).fields).toEqual(["correction"]);
    expect(await load(reference)).toEqual(before);
    expect(await history(reference)).toEqual([]);
  }
});

test("treatment details that visitors would not see stop the listing", async () => {
  const proof = { note: "Demo evidence", asset: null };
  // Without a treatment, and "Untreated" without evidence, hide what is written beside them.
  for (const treatment of [null, "none"]) {
    const input = { treatment, treatmentNote: "Minor oil", treatmentEvidence: null };
    expect((await refusal(edit("VG-001", input))).fields, String(treatment)).toEqual(["treatment"]);
  }
  await edit("VG-001", { treatment: "oiled", treatmentNote: "Minor oil" });
  expect(await visible("demo-blue-sapphire")).toMatchObject({
    treatment: "oiled",
    treatmentNote: "Minor oil",
  });
  const untreated = { treatment: "none", treatmentNote: "No sign of heat" };
  await edit("VG-001", { ...untreated, treatmentEvidence: proof });
  expect(await visible("demo-blue-sapphire")).toMatchObject(untreated);

  // A draft may hold them, and says what is needed before it is published.
  await publication("VG-001", "draft");
  await edit("VG-001", { treatment: null });
  const { problems } = (await views.getGemEditor(String((await load("VG-001"))._id)))!;
  expect(problems.map(({ field }) => field)).toEqual(["treatment"]);
  expect((await refusal(publication("VG-001", "published"))).fields).toEqual(["treatment"]);
});

test("stock and publication cannot be set through an ordinary edit", async () => {
  for (const input of [{ stock: "sold" }, { publication: "published" }, { reference: "VG-9" }]) {
    await expect(edit("VG-001", input)).rejects.toThrow(InventoryError);
  }
});

test("a stale change of any kind is refused", async () => {
  const { _id, revision } = await load("VG-001");
  const id = String(_id);
  await edit("VG-001", { name: "Newer name" });
  for (const attempt of [
    () => gems.updateGem(id, revision, { priceUsd: "1" }),
    () => gems.setPublication(id, revision, "archived"),
    () => gems.changeStock(id, revision, { to: "sold", correction: null }),
  ]) {
    expect((await refusal(attempt())).code).toBe("conflict");
  }
  expect(await load("VG-001")).toMatchObject({ name: "Newer name", stock: "available" });
  expect(await history("VG-001")).toEqual([]);
});

test("two people cannot sell and reserve the same stone at once", async () => {
  const { _id, revision } = await load("VG-001");
  const results = await Promise.allSettled(
    ["sold", "reserved"].map((to) =>
      gems.changeStock(String(_id), revision, { to, correction: null }),
    ),
  );
  expect(results.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
  expect(await history("VG-001")).toHaveLength(1);
});

test("an archived gem is hidden, locked and can be restored", async () => {
  await edit("VG-001", { slug: "renamed" });
  await publication("VG-001", "archived");
  for (const slug of ["renamed", "demo-blue-sapphire"]) expect(await findPublicGem(slug)).toBeNull();
  for (const attempt of [() => edit("VG-001", { name: "Other" }), () => stock("VG-001", "sold")]) {
    expect((await refusal(attempt())).fields).toEqual(["publication"]);
  }
  expect((await refusal(publication("VG-001", "published"))).fields).toEqual(["publication"]);

  await publication("VG-001", "draft");
  expect(await findPublicGem("renamed")).toBeNull();
  const { publishedAt } = await load("VG-001");
  await publication("VG-001", "published");
  expect((await load("VG-001")).publishedAt).toEqual(publishedAt);
  expect(await findPublicGem("demo-blue-sapphire")).toEqual({ kind: "redirect", slug: "renamed" });
});

test("a duplicate is a private draft without another stone's proof", async () => {
  const copy = await gems.duplicateGem(String((await load("VG-001"))._id), " vg-300 ");
  expect(copy).toMatchObject({
    reference: "VG-300",
    slug: "demo-blue-sapphire-vg-300",
    publication: "draft",
    stock: "available",
    publishedAt: null,
    colour: "Blue",
    caratMilli: 1520,
    priceUsdMinor: 85_000,
    gallery: [],
    cover: null,
    lab: null,
    reportNumber: null,
    reportAsset: null,
    originEvidence: null,
    classificationEvidence: null,
    featured: false,
    revision: 1,
  });
  const again = gems.duplicateGem(String(copy._id), "VG-300");
  expect(await refusal(again)).toEqual({ code: "duplicate", fields: ["reference"] });
  expect((await refusal(gems.duplicateGem(String(copy._id), "a b"))).fields).toEqual(["reference"]);
});

test("a name must describe the stone before publication", async () => {
  for (const name of ["VG-006", "12", "??"]) {
    const { _id, ...gem } = await load("VG-006");
    const problems = gems.publicationProblems({ _id, ...gem, name }, { category: null, assets: [] });
    expect(problems.map(({ field }) => field)).toContain("name");
  }
});

test("a cover cannot be withdrawn while its listing is being published", async () => {
  await publication("VG-001", "draft");
  const gem = await load("VG-001");
  await Promise.allSettled([
    gems.setPublication(String(gem._id), gem.revision, "published"),
    withdrawAsset(String(gem.cover), 1),
  ]);
  const after = await load("VG-001");
  const cover = await Asset.findById(after.cover).lean();
  expect([after.publication, cover!.state]).toEqual(
    after.publication === "published" ? ["published", "approved"] : ["draft", "withdrawn"],
  );
});

test("the list searches, filters and pages in a fixed order", async () => {
  await seedDemoCatalogue();
  const list = (change: Partial<GemListQuery> = {}) =>
    views.listGems({
      search: "",
      publication: "current",
      stock: "any",
      category: null,
      page: 1,
      ...change,
    });
  const references = async (change: Partial<GemListQuery>) =>
    (await list(change)).gems.map((gem) => gem.reference).sort();

  const [first, second] = [await list(), await list({ page: 2 })];
  expect([first.total, first.pages, first.gems.length, second.gems.length]).toEqual([31, 2, 24, 7]);
  expect(new Set([...first.gems, ...second.gems].map(({ id }) => id)).size).toBe(31);
  expect(await references({ search: "vg-00" })).toHaveLength(8);
  expect(await references({ search: "HIDDEN draft" })).toEqual(["VG-006"]);
  expect(await references({ search: ".*" })).toEqual([]);
  expect(await references({ search: "hidden\0draft" })).toEqual(["VG-006"]);
  expect(await references({ publication: "draft" })).toEqual(["VG-006"]);
  expect(await references({ publication: "archived" })).toEqual(["VG-007"]);
  expect(await references({ stock: "reserved" })).toEqual(["VG-004"]);
  expect(await references({ stock: "sold" })).toEqual(["VG-005"]);
  const spinels = (await Category.findOne({ slug: "demo-spinels" }).lean())!;
  expect(await references({ category: String(spinels._id) })).toHaveLength(5);
});

test("the demo catalogue is complete and publishable", async () => {
  expect(await seedDemoCatalogue()).toBe(32);
  const all = await Gem.find({ publication: "published" }).lean();
  for (const gem of all) {
    const category = await Category.findById(gem.category).lean();
    const assets = await Asset.find({ _id: { $in: gem.gallery } }).lean();
    expect(gems.publicationProblems(gem, { category, assets }), gem.reference).toEqual([]);
    expect(gem.name).toMatch(/^Demo /);
  }
  expect(new Set(all.map((gem) => String(gem.category))).size).toBe(5);
  expect(all.filter((gem) => !gem.reportAsset).length).toBeGreaterThan(20);
  expect(new Set(all.map((gem) => gem.priceUsdMinor)).size).toBeLessThan(all.length);
});

test("a preview shows what publication would, and stays private", async () => {
  const id = String((await load("VG-006"))._id);
  expect(await views.previewGem(id)).toMatchObject({ reference: "VG-006", prices: null });
  // The photograph that nobody approved is left out.
  expect((await views.previewGem(id))!.gallery).toHaveLength(1);
  expect(await visible("demo-hidden-draft")).toBeNull();
  expect(await views.previewGem("nonsense")).toBeNull();
});

test("the editor gives back what was typed", async () => {
  const id = String((await load("VG-001"))._id);
  await edit("VG-001", { carats: "2", lengthMm: "5.905", priceUsd: "1000" });
  const editor = (await views.getGemEditor(id))!;
  expect(editor.saved.values).toMatchObject({
    carats: "2.00",
    lengthMm: "5.905",
    priceUsd: "1000.00",
    originProof: "Demo evidence, not a real document",
    originFile: "",
  });
  expect(editor.history).toMatchObject([{ text: "USD price: 850.00 to 1000.00" }]);
});

const category = async (slug: string) => (await Category.findOne({ slug }).lean())!;
const form = (name: string, slug: string, active = true) => ({ name, slug, description: "", active });

test("categories are added, renamed and ordered", async () => {
  await categories.createCategory(form("Topaz", "topaz"));
  const garnets = await category("demo-garnets");
  await categories.updateCategory(String(garnets._id), 1, form("Garnets", "garnets"));
  expect((await categories.listCategories()).map(({ name, gems }) => [name, gems])).toEqual([
    ["Demo Sapphires", 4],
    ["Garnets", 3],
    ["Topaz", 0],
  ]);
  expect(await Redirect.findOne({ scope: "category", from: "demo-garnets" }).lean()).toMatchObject({
    target: garnets._id,
  });
  expect(await visible("demo-reserved")).toMatchObject({ category: { name: "Garnets" } });

  const ids = (await categories.listCategories()).map(({ id }) => id).reverse();
  await categories.orderCategories(ids);
  expect((await categories.listCategories()).map(({ id }) => id)).toEqual(ids);
  for (const wrong of [ids.slice(1), [...ids.slice(1), ids[1]], [...ids, "0".repeat(24)]]) {
    expect((await refusal(categories.orderCategories(wrong))).code).toBe("conflict");
  }

  for (const [input, field] of [
    [form("topaz", "other"), "name"],
    [form("Other", "topaz"), "slug"],
    [form("Other", "demo-garnets"), "slug"],
  ] as const) {
    expect(await refusal(categories.createCategory(input))).toEqual({
      code: "duplicate",
      fields: [field],
    });
  }
  // Several problems read as sentences, in the order of the form.
  await expect(categories.createCategory(form("", ""))).rejects.toThrow(
    "Enter a name. Use lowercase letters, numbers and single hyphens.",
  );
  const stale = categories.updateCategory(String(garnets._id), 1, form("Again", "again"));
  expect((await refusal(stale)).code).toBe("conflict");
});

test("a category in use is neither deleted nor hidden", async () => {
  const garnets = await category("demo-garnets");
  const id = String(garnets._id);
  expect((await refusal(categories.deleteCategory(id, 1))).fields).toEqual(["category"]);
  const hide = () => categories.updateCategory(id, 1, form("Demo Garnets", "demo-garnets", false));
  expect((await refusal(hide())).fields).toEqual(["active"]);

  // An archived gem still counts, because it can be restored.
  for (const reference of ["VG-003", "VG-004", "VG-005"]) await publication(reference, "archived");
  expect((await refusal(categories.deleteCategory(id, 1))).fields).toEqual(["category"]);
  await hide();
  await publication("VG-003", "draft");
  expect((await refusal(publication("VG-003", "published"))).fields).toEqual(["category"]);

  await categories.createCategory(form("Unused", "unused"));
  const unused = await category("unused");
  await categories.deleteCategory(String(unused._id), 1);
  expect(await Category.exists({ slug: "unused" })).toBeNull();
});

test("a category cannot be deleted while a gem moves into it", async () => {
  for (let round = 0; round < 5; round += 1) {
    await categories.createCategory(form(`Race ${round}`, `race-${round}`));
    const target = await category(`race-${round}`);
    await Promise.allSettled([
      categories.deleteCategory(String(target._id), 1),
      edit("VG-006", { category: String(target._id) }),
    ]);
    const chosen = (await load("VG-006")).category;
    expect(await Category.exists({ _id: chosen })).not.toBeNull();
  }
});
