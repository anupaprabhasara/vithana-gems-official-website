import mongoose from "mongoose";
import { beforeAll, expect, test, vi } from "vitest";
import { contentKeys, contentProblems, contentSchemas, type ContentValues } from "@/lib/content";
import { enquiryStates } from "@/lib/enquiry";
import { publicationStates, stockStates, treatments } from "@/lib/gem";
import { assetStates } from "@/lib/media";
import { moneyText } from "@/lib/money";
import { ownerPages } from "@/lib/site";
import { sriLankanDay, startOfDay } from "@/lib/time";
import { rowStates, transferFormats, transferStates } from "@/lib/transfer";
import { getBusinessReport } from "@/server/admin/business-report";
import { getContentEditor, saveDraft } from "@/server/admin/content";
import { setPublication } from "@/server/admin/gems";
import { countInbox } from "@/server/admin/inbox";
import { listPrivacyEvents, planRetention } from "@/server/admin/privacy";
import { getGemMedia } from "@/server/admin/media";
import { confirmTransfer, continueTransfer, createImport, createRestore, getTransfer, listTransfers, readTransfer } from "@/server/admin/transfers";
import { findMissingContent } from "@/server/content";
import { toPublicBrand } from "@/server/public-content";
import { connectDatabase, disconnectDatabase } from "@/server/database";
import { models } from "@/server/indexes";
import { fileSize, removeFile } from "@/server/media/storage";
import { Asset } from "@/server/models/asset";
import { Content, ContentVersion } from "@/server/models/content";
import { Enquiry } from "@/server/models/enquiry";
import { Gem } from "@/server/models/gem";
import { InventoryEvent } from "@/server/models/inventory-event";
import { StoreSettingsModel } from "@/server/models/store-settings";
import { Transfer, TransferRow } from "@/server/models/transfer";
import { resetDatabase } from "../../scripts/fixtures";
import { countRecords, seedSampleShop } from "../../scripts/samples";
import { setUpTestDatabase } from "../setup/database";

vi.mock("@/server/admin/access", () => ({ requireAdmin: async () => {} }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: "localhost" }) }));

/** Every record as text, by collection. Files are compared by size only. */
async function everything() {
  const found: Record<string, string[]> = {};
  for (const model of models) {
    const records = await model.collection.find().sort({ _id: 1 }).toArray();
    found[model.modelName] = records.map(({ data, ...record }) =>
      JSON.stringify({ ...record, ...(data && { size: data.length?.() ?? 0 }) }),
    );
  }
  return found;
}

setUpTestDatabase();
let original: Awaited<ReturnType<typeof everything>>;
beforeAll(async () => {
  // One moment for all of it, so that no midnight falls between two steps.
  const now = startOfDay(sriLankanDay(new Date())).getTime() + 15 * 3_600_000;
  vi.useFakeTimers({ toFake: ["Date"], now });
  await resetDatabase();
  await seedSampleShop();
  original = await everything();
}, 90_000);

test("every collection has sample records, but for the two that only the site may write", async () => {
  const empty = Object.entries(await countRecords()).filter(([, count]) => count === 0);
  expect(empty.map(([name]) => name).sort()).toEqual(["AdminSession", "RateCount"]);
});

test("every record obeys its model", async () => {
  for (const model of models as mongoose.Model<unknown>[]) {
    for (const record of await model.find().lean()) await new model(record).validate();
  }
});

test("a second run changes nothing", async () => {
  await seedSampleShop();
  expect(await everything()).toEqual(original);
}, 60_000);

test("stones come in every state, and with every kind of gap", async () => {
  const gems = await Gem.find().lean();
  expect(gems.length).toBeGreaterThanOrEqual(50);
  for (const state of publicationStates) expect(gems.some(({ publication }) => publication === state)).toBe(true);
  for (const state of stockStates) expect(gems.filter(({ stock }) => stock === state).length).toBeGreaterThan(1);
  expect(new Set(gems.map(({ treatment }) => treatment))).toEqual(new Set([...treatments, null]));
  const listed = gems.filter(({ publication }) => publication === "published");
  for (const fact of ["caratMilli", "type", "colour", "shape", "origin", "classification", "reportAsset"] as const) {
    expect(listed.some((gem) => gem[fact] === null), fact).toBe(true);
    expect(listed.some((gem) => gem[fact] !== null), fact).toBe(true);
  }
  for (const gem of gems) expect(gem.name).toMatch(/^Demo /);
});

test("the history of each stone ends at what it is now", async () => {
  for (const gem of await Gem.find().lean()) {
    const events = await InventoryEvent.find({ gem: gem._id }).sort({ createdAt: 1, _id: 1 }).lean();
    const now = {
      usd: gem.priceUsdMinor && moneyText(gem.priceUsdMinor),
      lkr: gem.priceLkrMinor && moneyText(gem.priceLkrMinor),
      stock: gem.stock,
      publication: gem.publication,
    };
    for (const change of ["usd", "lkr", "stock", "publication"] as const) {
      const steps = events.filter((event) => event.change === change);
      steps.forEach((step, index) => index && expect(step.from).toBe(steps[index - 1].to));
      if (steps.length) expect(steps.at(-1)!.to, `${gem.reference} ${change}`).toBe(now[change]);
      else expect([null, "available", "draft"], `${gem.reference} ${change}`).toContain(now[change]);
    }
  }
});

test("files are in every state of the review and are really there", async () => {
  const files = await Asset.find().lean();
  // "Deleting" lasts for a moment and cannot be left on purpose.
  expect(new Set(files.map(({ state }) => state))).toEqual(new Set(assetStates.filter((state) => state !== "deleting")));
  for (const { state, storageKey, cleanKey } of files) {
    expect(await fileSize(storageKey)).toEqual(state === "pending" ? null : expect.any(Number));
    if (cleanKey) expect(await fileSize(cleanKey)).toBeGreaterThan(0);
  }
});

test("requests stand at every stage, with follow-ups late, due and to come", async () => {
  const requests = await Enquiry.find().lean();
  for (const kind of ["quotation", "contact"] as const) {
    const states = new Set(requests.filter((request) => request.kind === kind).map(({ state }) => state));
    expect(states).toEqual(new Set(enquiryStates[kind]));
  }
  const today = sriLankanDay(new Date());
  const days = requests.flatMap(({ followUpOn }) => followUpOn ?? []);
  expect([days.some((day) => day < today), days.includes(today), days.some((day) => day > today)]).toEqual([true, true, true]);
  expect(await countInbox()).toMatchObject({ quotation: { new: 3, due: 2 }, contact: { new: 2, due: 1 } });
  for (const gem of await Gem.find().lean()) {
    const count = requests.filter(({ quote }) => String(quote?.gem) === String(gem._id)).length;
    expect(gem.quotationCount, gem.reference).toBe(count);
  }
});

test("nobody in the sample data exists or can be reached", async () => {
  for (const { email, phone, erasedAt } of await Enquiry.find().lean()) {
    if (erasedAt) continue;
    expect(email).toMatch(/@([a-z.]+\.)?example\.com$/);
    // Kept free for fiction in each country, or impossible as in Sri Lanka.
    if (phone) expect(phone).toMatch(/^\+(94000000\d\d|447700900\d{3}|3319900\d{4}|120255501\d\d|61491570156)$/);
  }
  const brand = (await Content.findById("brand").lean())!.published as { email: string; phone: string; whatsapp: string };
  expect(brand).toMatchObject({ email: "shop@example.com", phone: "+94 00 000 0000", whatsapp: "+94 00 000 0000" });
});

test("one social link is public and one waits unconfirmed, and neither is anybody's account", async () => {
  const { draft, published } = (await Content.findById("brand").lean())! as unknown as Record<"draft" | "published", ContentValues["brand"]>;
  expect(toPublicBrand(published).social).toEqual([{ network: "instagram", url: "https://www.instagram.com/" }]);
  expect(draft.social.map(({ verified }) => verified)).toEqual([true, false]);
  expect(toPublicBrand(draft).social).toHaveLength(1);
  // The site itself keeps such a link from being published.
  expect(contentProblems("brand", draft).map(({ field }) => field)).toEqual(["social.1.verified"]);
  for (const { url } of draft.social) expect(new URL(url)).toMatchObject({ pathname: "/", search: "" });
});

test("a replacement photograph waits beside the listing whose photograph it will take over", async () => {
  const waiting = (await Asset.findOne({ replaces: { $ne: null } }).lean())!;
  expect(waiting.state).toBe("quarantined");
  const listing = (await getGemMedia(String(waiting.gem)))!;
  expect(listing.photos.map(({ id }) => id)).toContain(String(waiting.replaces));
  expect(listing.waiting.map(({ id }) => id)).toEqual([String(waiting._id)]);
});

test("a stone that an undone import had added was never public", async () => {
  const [row] = await TransferRow.find({ action: "archive" }).lean();
  const gem = (await Gem.findById(row.gem).lean())!;
  expect(gem).toMatchObject({ publication: "archived", publishedAt: null, revision: row.appliedRevision });
  const added = (await TransferRow.findOne({ gem: gem._id, action: "add" }).lean())!;
  expect(added).toMatchObject({ state: "applied", undo: null, before: null, appliedRevision: row.revision });
  expect((await Transfer.findById(row.transfer).lean())!.source).toEqual(added.transfer);
});

test("the site's own review of a sample file finds what the sample says", async () => {
  expect(new Set((await Transfer.distinct("format")).filter(Boolean))).toEqual(new Set(transferFormats));
  const lines = async (transfer: unknown) =>
    (await TransferRow.find({ transfer: transfer as string }).sort({ line: 1 }).lean()).map(
      ({ reference, action, state, stock, fields, changes, warnings, revision }) =>
        JSON.stringify({ reference, action, state, stock, fields: Object.entries(fields).sort(), changes, warnings, revision }),
    );
  const sample = (await Transfer.findOne({ fileName: "sample-stock-and-treatment.xlsx" }).lean())!;
  const file = (await readTransfer(String(sample._id), "original", "xlsx"))!;
  const own = await createImport(file.body, "again.xlsx");
  expect(await lines(own)).toEqual(await lines(sample._id));
  const rows = await TransferRow.find({ transfer: sample._id }).lean();
  expect(rows.some(({ stock }) => stock === "reserved")).toBe(true);
  expect(rows.some(({ warnings }) => warnings.length)).toBe(true);
  await Transfer.deleteOne({ _id: own });
  await TransferRow.deleteMany({ transfer: own });
  await removeFile(`imports/${own}.xlsx`);
});

test("every page is published and says that it is a sample", async () => {
  await connectDatabase();
  const records = await Content.find().lean();
  expect(records.map(({ _id }) => _id).sort()).toEqual([...contentKeys].sort());
  for (const { _id, draft, published, revision } of records) {
    expect(contentSchemas[_id].safeParse(draft).success, _id).toBe(true);
    if (published) expect(contentProblems(_id, published), _id).toEqual([]);
    const { saved, history } = await getContentEditor(_id);
    expect([saved.revision, history[0].revision], _id).toEqual([revision, revision]);
  }
  for (const key of ["home", "gems", "contact", "brand", "banners", ...ownerPages] as const) {
    expect(JSON.stringify(records.find(({ _id }) => _id === key)!.published), key).toMatch(/sample/i);
  }
  expect(await findMissingContent()).toEqual([]);
  const actions = new Set((await ContentVersion.find().lean()).map(({ action }) => action));
  expect(actions).toEqual(new Set(["saved", "published", "withdrawn", "restored"]));
});

test("reports, removals and the retention period have something to show", async () => {
  const today = sriLankanDay(new Date());
  const report = await getBusinessReport({ from: sriLankanDay(new Date(Date.now() - 29 * 86_400_000)), to: today });
  expect(report.source).toBe("test");
  expect(report.topGems).toHaveLength(10);
  expect(report.speed.every(({ readings }) => readings > 0)).toBe(true);
  expect(report.won).toBeGreaterThan(0);
  expect(report.lost).toBeGreaterThan(0);
  expect(await planRetention()).toMatchObject({ months: 24, confirmed: true, total: 2 });
  expect(await listPrivacyEvents()).toHaveLength(4);
});

test("sample imports can be opened, confirmed, continued and undone like real ones", async () => {
  const transfers = await listTransfers();
  expect(new Set(transfers.map(({ state }) => state))).toEqual(new Set(transferStates));
  const rows = await TransferRow.find().lean();
  // "Refused" needs a change between the review and its turn.
  expect(new Set(rows.map(({ state }) => state))).toEqual(new Set(rowStates.filter((state) => state !== "refused")));
  const named = async (fileName: string) => (await Transfer.findOne({ fileName, kind: "import" }).lean())!;

  const waiting = await named("sample-new-stones.csv");
  await confirmTransfer(String(waiting._id), waiting.digest);
  expect(await continueTransfer(String(waiting._id))).toEqual({ left: 0 });
  expect(await Gem.findOne({ reference: "SAMPLE-101" }).lean()).toMatchObject({ publication: "draft", priceUsdMinor: 41_000 });

  const stopped = await named("sample-interrupted.csv");
  await continueTransfer(String(stopped._id));
  expect(await Gem.findOne({ reference: "VG-020" }).lean()).toMatchObject({ priceUsdMinor: 69_900 });

  const broken = await named("sample-with-problems.csv");
  await expect(confirmTransfer(String(broken._id), broken.digest)).rejects.toThrow();

  const restore = await createRestore(String((await named("sample-prices.csv"))._id));
  const view = await getTransfer(restore);
  expect(JSON.stringify(view)).toContain("395.00");
});

test("drafts wait for exactly what they lack", async () => {
  const refusal = async (name: string) => {
    const gem = (await Gem.findOne({ name }).lean())!;
    const answer = await setPublication(String(gem._id), gem.revision, "published").then(() => null, (error) => error);
    return answer?.problems.map(({ field }: { field: string }) => field) ?? null;
  };
  expect(await refusal("Demo Bare Draft")).toEqual(["category", "cover", "priceUsd", "priceLkr"]);
  expect(await refusal("Demo Draft without a USD Price")).toEqual(["priceUsd"]);
  expect(await refusal("Demo Wooden Gem Box")).toEqual(["category"]);
  expect(await refusal("Demo Draft in a Hidden Category")).toEqual(["category"]);
  expect(await refusal("Demo Draft with Loose Treatment Details")).toEqual(["treatment"]);
  expect(await refusal("Demo Finished Draft")).toBeNull();
});

test("after all this use, the seed puts everything back", async () => {
  expect(await everything()).not.toEqual(original);
  await seedSampleShop();
  expect(await everything()).toEqual(original);
}, 60_000);

test("early in the morning a second run changes nothing either", async () => {
  // Before nine o'clock most of what the samples call "today" is still to come.
  const now = Date.now();
  vi.setSystemTime(startOfDay(sriLankanDay(new Date())).getTime() + 6 * 3_600_000);
  await seedSampleShop();
  const morning = await everything();
  vi.setSystemTime(Date.now() + 60_000);
  await seedSampleShop();
  expect(await everything()).toEqual(morning);
  vi.setSystemTime(now);
  await seedSampleShop();
}, 60_000);

test("texts and settings that somebody made are never replaced", async () => {
  await Content.deleteOne({ _id: "about" });
  await ContentVersion.deleteMany({ key: "about" });
  const own = { title: "My own story", blocks: [], seoTitle: "", seoDescription: "", shareImage: "" };
  await saveDraft("about", 0, own);
  await StoreSettingsModel.collection.updateOne({ _id: "store" as never }, { $set: { createdAt: new Date(), defaultCurrency: "LKR" } });
  expect((await seedSampleShop()).kept).toEqual(["settings", "about"]);
  expect((await Content.findById("about").lean())!.draft).toEqual(own);
  expect((await StoreSettingsModel.findById("store").lean())!.defaultCurrency).toBe("LKR");
}, 60_000);

test("nothing is written outside a local database", async () => {
  const uri = process.env.MONGODB_URI;
  await disconnectDatabase();
  process.env.MONGODB_URI = "mongodb+srv://sample.invalid/vithana";
  await expect(seedSampleShop()).rejects.toThrow(/^Refused/);
  process.env.MONGODB_URI = uri;
});
