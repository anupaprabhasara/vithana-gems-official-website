import mongoose from "mongoose";
import { beforeAll, beforeEach, expect, test, vi } from "vitest";
import * as categoryActions from "@/app/admin/(signed-in)/categories/actions";
import * as contentActions from "@/app/admin/(signed-in)/content/actions";
import * as enquiryActions from "@/app/admin/(signed-in)/enquiries/actions";
import * as gemActions from "@/app/admin/(signed-in)/gems/actions";
import * as importActions from "@/app/admin/(signed-in)/imports/actions";
import * as mediaActions from "@/app/admin/(signed-in)/media/actions";
import * as privacyActions from "@/app/admin/(signed-in)/privacy/actions";
import * as settingActions from "@/app/admin/(signed-in)/settings/actions";
import * as report from "@/server/admin/business-report";
import * as categories from "@/server/admin/categories";
import * as content from "@/server/admin/content";
import * as enquiries from "@/server/admin/enquiries";
import * as views from "@/server/admin/gem-views";
import * as gems from "@/server/admin/gems";
import * as inbox from "@/server/admin/inbox";
import * as media from "@/server/admin/media";
import * as privacy from "@/server/admin/privacy";
import * as settings from "@/server/admin/settings";
import * as stock from "@/server/admin/stock";
import * as transfers from "@/server/admin/transfers";
import { sendMessage } from "@/server/enquiries";
import { InventoryError } from "@/server/operations";
import { seedDemoData } from "../../scripts/fixtures";
import { setUpTestDatabase } from "../setup/database";
import { contactInput } from "../setup/enquiry";

// Every administrator operation, called as nobody and with values that no form sends.

const access = vi.hoisted(() => ({ allowed: true }));
vi.mock("@/server/admin/access", () => ({
  requireAdmin: async () => {
    if (!access.allowed) throw new Error("refused");
  },
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: "localhost" }) }));

type Work = (...values: unknown[]) => Promise<unknown>;
const operationsIn = (modules: object[]) =>
  modules
    .flatMap((module) => Object.entries(module))
    // Helpers that read nothing answer at once.
    .filter(([name, value]) => typeof value === "function" && !helpers.includes(name)) as [string, Work][];
const helpers = [
  "gemListFilter",
  "toSavedGem",
  "publicationProblems",
  "rangeProblem",
  "plannedProblems",
  "dropOldEvidence",
];
const operations = operationsIn([
  categories, content, enquiries, gems, inbox, media, privacy, report, settings, stock, transfers, views,
]);
const actions = operationsIn([
  categoryActions, contentActions, enquiryActions, gemActions, importActions, mediaActions, privacyActions, settingActions,
]);

setUpTestDatabase();
let message = "";
beforeAll(async () => {
  await seedDemoData();
  const sent = await sendMessage(contactInput(), "test");
  if (sent.ok) message = sent.reference;
});
beforeEach(() => {
  access.allowed = true;
});

/** Everything that is stored, as text. */
async function contents() {
  const db = mongoose.connection.db!;
  const names = (await db.listCollections().toArray()).map(({ name }) => name).sort();
  const records = names.map((name) => db.collection(name).find().sort({ _id: 1 }).toArray());
  return JSON.stringify(await Promise.all(records));
}

test("every operation and server action refuses a stranger before anything else", async () => {
  access.allowed = false;
  const before = await contents();
  expect(operations.length).toBeGreaterThan(50);
  expect(actions.length).toBeGreaterThan(25);
  for (const [name, work] of [...operations, ...actions]) {
    await expect(work({ $ne: null }, { $ne: null }, { $ne: null }), name).rejects.toThrow("refused");
  }
  expect(await contents()).toBe(before);
});

test("operators and odd values in place of real ones find and change nothing", async () => {
  const record = async (name: string, filter: object) =>
    (await mongoose.connection.db!.collection(name).findOne(filter))!;
  const gem = String((await record("gems", { reference: "VG-006" }))._id);
  const file = String((await record("assets", { state: "approved" }))._id);
  const category = String((await record("categories", {}))._id);
  const newCategory = { name: "New", slug: "new", description: "", active: true };
  const list = { search: "", publication: "current", stock: "any", category: null, page: 1 };
  // Real values with an outdated revision, so that only the changed value counts.
  const calls: Record<string, unknown[]> = {
    // These receive only what the code itself chose, or a page or import has checked.
    listDrafts: [],
    listRecentGems: [],
    getContentEditor: [],
    previewContent: [],
    applyPlannedChange: [],
    createCategory: [newCategory],
    updateCategory: [category, 99, newCategory],
    orderCategories: [[category]],
    deleteCategory: [category, 99],
    getSavedContent: ["about"],
    saveDraft: ["about", 0, {}],
    publishContent: ["about", 0, true],
    withdrawContent: ["about", 0],
    restoreContent: ["about", 0, 1],
    listEnquiries: [{ kind: "contact", search: "", state: "any", from: null, to: null, due: false, page: 1 }],
    getEnquiry: [message],
    createGem: [{ reference: "NEW-1", slug: "new-1", name: "New" }],
    duplicateGem: [gem, "NEW-2"],
    updateGem: [gem, 99, { name: "New", gallery: [], cover: null, category, priceUsd: "1", featured: true }],
    setPublication: [gem, 99, "archived"],
    changeStock: [gem, 99, { to: "sold", correction: null }],
    moveEnquiry: [message, 99, "replied"],
    setFollowUp: [message, 99, "2099-01-01"],
    addNote: [message, "Note"],
    requestUpload: [{ kind: "photo", type: "image/jpeg", size: 5, fileName: "a.jpg", gem, replaces: null }],
    finishUpload: [file],
    cancelUpload: [file],
    openUpload: [file],
    approveAsset: [file, { revision: 99, alt: "Stone", confirmed: true }],
    rejectAsset: [file, { revision: 99, reason: "" }],
    withdrawAsset: [file, 99],
    updateAlt: [file, 99, "Stone"],
    attachAsset: [file, "VG-006"],
    listAssets: [{ state: "approved", page: 1 }],
    getGemMedia: [gem],
    readAssetFile: [file, "clean"],
    listEvidenceFiles: [gem],
    deleteUnused: [[file]],
    eraseEnquiry: [{ reference: message, reason: "requested", confirmed: true }],
    applyRetention: [{ references: [message], confirmed: true }],
    eraseTestimonialHistory: [{ revision: 1, confirmed: true }],
    getBusinessReport: [{ from: "2026-01-01", to: "2026-02-01" }],
    updateSettings: [99, { values: {}, confirmed: {} }],
    exportGems: [list, "csv"],
    transferTemplate: ["csv"],
    createImport: [Buffer.from("x"), "a.csv"],
    discardTransfer: [gem],
    confirmTransfer: [gem, "x"],
    continueTransfer: [gem],
    createRestore: [gem],
    getTransfer: [gem, 1],
    readTransfer: [gem, "snapshot", "csv"],
    listGems: [list],
    getGemEditor: [gem],
    previewGem: [gem],
  };
  // A new operation has to be added above.
  const withInput = operations.filter(([, work]) => work.length > 0);
  expect(withInput.map(([name]) => name).filter((name) => !(name in calls))).toEqual([]);

  const hostile = [{ $ne: null }, { $gt: "" }, { $where: "true" }, ["x"], -1, Number.NaN];
  const before = await contents();
  for (const [name, work] of withInput) {
    const values = calls[name];
    const tries = values.flatMap((value, at) =>
      hostile.flatMap((odd) => [
        values.with(at, odd),
        ...(value && Object.getPrototypeOf(value) === Object.prototype
          ? Object.keys(value).map((key) => values.with(at, { ...value, [key]: odd }))
          : []),
      ]),
    );
    for (const odd of tries) {
      const what = `${name} ${JSON.stringify(odd)}`;
      const failure = await work(...odd).then(
        () => null,
        (error: unknown) => error,
      );
      // Reading may find nothing. Whatever is refused gets a message for the owner.
      if (failure) expect(failure, what).toBeInstanceOf(InventoryError);
    }
  }
  expect(await contents()).toBe(before);
});
