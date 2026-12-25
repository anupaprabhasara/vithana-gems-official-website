import { beforeEach, expect, test, vi } from "vitest";
import {
  createGem,
  publicationProblems,
  updateGem,
} from "@/server/admin/gems";
import { InventoryError } from "@/server/operations";
import { findPublicGem } from "@/server/gems";
import { createIndexes } from "@/server/indexes";
import { Asset } from "@/server/models/asset";
import { Category } from "@/server/models/category";
import { Gem } from "@/server/models/gem";
import { StoreSettingsModel } from "@/server/models/store-settings";
import { getServerSettings, toPublicSettings } from "@/server/settings";
import { defaultStoreSettings } from "@/lib/settings";
import { resetDatabase, seedDemoData } from "../../scripts/fixtures";
import { setUpTestDatabase } from "../setup/database";

// The rules are under test here; admin-access.test.ts covers the guard.
vi.mock("@/server/admin/access", () => ({ requireAdmin: async () => {} }));

setUpTestDatabase();
beforeEach(async () => {
  await resetDatabase();
  await seedDemoData();
});

const load = async (reference: string) => {
  const gem = await Gem.findOne({ reference }).lean();
  if (!gem) throw new Error(`Missing fixture ${reference}`);
  return gem;
};
const edit = async (reference: string, input: unknown) => {
  const { _id, revision } = await load(reference);
  return updateGem(String(_id), revision, input);
};
const refusal = async (work: Promise<unknown>) => {
  const error = await work.then(
    () => null,
    (reason: unknown) => reason,
  );
  if (!(error instanceof InventoryError)) throw error ?? new Error("Not refused");
  return { code: error.code, fields: error.problems.map(({ field }) => field) };
};

test("seeding again restores demo records and keeps others", async () => {
  await createGem({ reference: "OWN-1", slug: "own-1", name: "Own" });
  await edit("VG-001", { name: "Changed" });
  await seedDemoData();
  expect((await load("VG-001")).name).toBe("Demo Blue Sapphire");
  expect(await Gem.countDocuments()).toBe(8);
});

test("published fixtures satisfy the publication rules", async () => {
  const published = await Gem.find({ publication: "published" }).lean();
  expect(new Set(published.map((gem) => gem.stock)).size).toBe(3);
  for (const gem of published) {
    const category = await Category.findById(gem.category).lean();
    const assets = await Asset.find({ _id: { $in: gem.gallery } }).lean();
    expect(publicationProblems(gem, { category, assets })).toEqual([]);
  }
});

test("changing one price never moves the other", async () => {
  expect(await edit("VG-001", { priceUsd: "900.01" })).toMatchObject({
    priceUsdMinor: 90_001,
    priceLkrMinor: 26_500_000,
    revision: 2,
  });
  expect(await edit("VG-001", { priceLkr: "270000" })).toMatchObject({
    priceUsdMinor: 90_001,
    priceLkrMinor: 27_000_000,
    caratMilli: 1520,
  });
});

test("duplicate references and slugs are refused", async () => {
  expect(
    await refusal(createGem({ reference: "vg-001", slug: "new", name: "New" })),
  ).toEqual({ code: "duplicate", fields: ["reference"] });
  expect(await refusal(edit("VG-001", { slug: "demo-sold" }))).toEqual({
    code: "duplicate",
    fields: ["slug"],
  });
  const attempts = await Promise.allSettled(
    ["one", "two"].map((slug) => createGem({ reference: "VG-100", slug, name: slug })),
  );
  expect(attempts.map(({ status }) => status).sort()).toEqual(["fulfilled", "rejected"]);
});

test("only one of two simultaneous edits is saved", async () => {
  const { _id, revision } = await load("VG-001");
  const results = await Promise.allSettled([
    updateGem(String(_id), revision, { priceUsd: "1" }),
    updateGem(String(_id), revision, { priceUsd: "2" }),
  ]);
  const failed = results.filter((result) => result.status === "rejected");
  expect(failed).toHaveLength(1);
  expect(failed[0].reason).toMatchObject({ code: "conflict" });
  expect((await load("VG-001")).revision).toBe(revision + 1);
});

test("an edit cannot leave a published gem incomplete", async () => {
  expect(await refusal(edit("VG-001", { priceLkr: "", cover: null }))).toEqual({
    code: "invalid",
    fields: ["cover", "priceLkr"],
  });
  expect((await load("VG-001")).priceLkrMinor).toBe(26_500_000);
  expect((await edit("VG-006", { priceUsd: null })).priceUsdMinor).toBeNull();
});

test("unknown categories, photos and covers are refused", async () => {
  const missing = "0".repeat(24);
  expect((await refusal(edit("VG-006", { category: missing }))).fields).toEqual(["category"]);
  expect((await refusal(edit("VG-006", { gallery: [missing] }))).fields).toEqual(["gallery"]);
  expect((await refusal(edit("VG-006", { cover: missing }))).fields).toEqual(["cover"]);
});

test("changing a claim discards the evidence for the old value", async () => {
  expect((await edit("VG-001", { colour: "Teal" })).originEvidence).not.toBeNull();
  const changed = await edit("VG-001", { origin: "Elsewhere" });
  expect(changed.originEvidence).toBeNull();
  expect(changed.classificationEvidence).not.toBeNull();
});

test("public lookups hide drafts and private fields", async () => {
  for (const slug of ["demo-hidden-draft", "demo-archived", "no-such-gem", "$ne"]) {
    expect(await findPublicGem(slug)).toBeNull();
  }
  const found = await findPublicGem("demo-tied-price");
  expect(found).toMatchObject({
    kind: "gem",
    gem: { reference: "VG-002", origin: null, treatment: null, quotable: true },
  });
  expect(JSON.stringify(found)).not.toMatch(/evidence|storageKey|demo\/VG|revision|_id/i);
});

test("old slugs lead straight to the current one and stay reserved", async () => {
  await edit("VG-001", { slug: "second" });
  await edit("VG-001", { slug: "third" });
  for (const slug of ["demo-blue-sapphire", "second"]) {
    expect(await findPublicGem(slug)).toEqual({ kind: "redirect", slug: "third" });
  }
  expect(
    await refusal(createGem({ reference: "VG-101", slug: "second", name: "Taken" })),
  ).toEqual({ code: "duplicate", fields: ["slug"] });

  // Returning to an old slug must not create a loop.
  await edit("VG-001", { slug: "demo-blue-sapphire" });
  expect(await findPublicGem("demo-blue-sapphire")).toMatchObject({ kind: "gem" });
  expect(await findPublicGem("third")).toEqual({
    kind: "redirect",
    slug: "demo-blue-sapphire",
  });
});

test("saved settings apply, and private ones stay on the server", async () => {
  expect(await getServerSettings()).toEqual({
    ...defaultStoreSettings,
    notificationEmail: null,
  });
  await StoreSettingsModel.create({
    _id: "store",
    ...defaultStoreSettings,
    soldPriceDisplay: "hide",
    notificationEmail: "owner@example.com",
  });
  const settings = await getServerSettings();
  expect(settings.notificationEmail).toBe("owner@example.com");
  expect(Object.keys(toPublicSettings(settings)).sort()).toEqual([
    "defaultCurrency",
    "phoneOrWhatsApp",
    "soldPriceDisplay",
  ]);
  expect(await findPublicGem("demo-sold")).toMatchObject({ gem: { prices: null } });
});

test("index setup is repeatable and never drops an index", async () => {
  await Gem.collection.createIndex({ colour: 1 }, { name: "added_by_hand" });
  expect(await createIndexes()).toEqual(["gems.added_by_hand"]);
  const names = (await Gem.collection.indexes()).map((index) => index.name);
  expect(names).toContain("added_by_hand");
});

test("price sorting uses its index and breaks ties by ID", async () => {
  for (const field of ["priceUsdMinor", "priceLkrMinor"] as const) {
    const query = () => Gem.find({ publication: "published" }).sort({ [field]: -1, _id: -1 });
    const plan = (await query().explain("queryPlanner")) as unknown as {
      queryPlanner: { winningPlan: unknown };
    };
    const winner = JSON.stringify(plan.queryPlanner.winningPlan);
    expect(winner).toContain(`publication_1_${field}_1__id_1`);
    expect(winner).not.toContain('"stage":"SORT"');
    const references = (await query().lean()).map((gem) => gem.reference);
    expect(references.slice(0, 2)).toEqual(["VG-002", "VG-001"]);
  }
});
