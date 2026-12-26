import { createHash } from "node:crypto";
import { changedFields, contentProblems, contentSchemas, startingContent, type AnyContent, type ContentKey } from "@/lib/content";
import { contactSchema, quotationSchema, type EnquiryKind, type EnquiryState } from "@/lib/enquiry";
import { suggestSlug } from "@/lib/gem-form";
import { createGemSchema, toGemFields, updateGemSchema } from "@/lib/gem-input";
import { answeredStates } from "@/lib/inbox";
import { ratings, visitDevices, vitals } from "@/lib/measure";
import { moneyText, parseMoney, type Currency } from "@/lib/money";
import { ERASED, type ErasureReason } from "@/lib/privacy";
import { addDays } from "@/lib/report";
import { defaultStoreSettings } from "@/lib/settings";
import { sriLankanDay, startOfDay } from "@/lib/time";
import type { CellChange, Cells, RowAction, RowState, TransferFormat, TransferState } from "@/lib/transfer";
import { loadRelations } from "@/server/gems";
import { models } from "@/server/indexes";
import { readFile } from "@/server/media/storage";
import { Asset } from "@/server/models/asset";
import { Category } from "@/server/models/category";
import { Content, ContentVersion } from "@/server/models/content";
import { DailyCount, type CountKind } from "@/server/models/daily-count";
import { Enquiry } from "@/server/models/enquiry";
import { Gem, type GemRecord } from "@/server/models/gem";
import { InventoryEvent, type InventoryEventRecord } from "@/server/models/inventory-event";
import { PrivacyEvent } from "@/server/models/privacy-event";
import { Redirect } from "@/server/models/redirect";
import { SETTINGS_ID, StoreSettingsModel } from "@/server/models/store-settings";
import { Transfer, TransferRow } from "@/server/models/transfer";
import { toPublicGem } from "@/server/public-gem";
import { toCells } from "@/server/spreadsheet/cells";
import { contentTypes, readTransferFile, writeTransferFile } from "@/server/spreadsheet/file";
import { day, id, putAll, putAssets, seedDemoCatalogue, sideBySide, storeFile } from "./fixtures";
import { contentHistory } from "./sample-content";
import { evidencePaper, referenceOf, sampleCategories, sampleStones } from "./sample-stones";
import { standInPhoto, standInReport } from "./stand-ins";

// A whole sample shop: every collection, every state and every page filled, so that
// each screen can be judged with something on it. People are fictional, addresses end
// in example.com and no telephone number can be reached. Sign-in sessions and the
// counts behind the limits are left out: only the site itself may make those.

const DAY = 86_400_000;
const demoIds = { $gte: id(0, 0), $lte: "de30ffffffffffffffffffff" };
const sha256 = (data: Buffer | string) => createHash("sha256").update(data).digest("hex");

/** That many days ago, at an hour in Sri Lanka, or as the day began if that is still to come. */
function moment(ago: number, hour = 10): Date {
  const midnight = startOfDay(sriLankanDay(new Date())).getTime() - ago * DAY;
  const at = midnight + hour * 3_600_000;
  // Not the present moment, which would be another one on every run.
  return new Date(at <= Date.now() ? at : midnight);
}

/**
 * Restores the sample shop. Repeating it changes nothing. Other stones, requests and
 * files are left alone, and so are texts and settings that were not made here. `open` is
 * for `trial-database.ts` only. Without it nothing but a local database is accepted.
 */
export async function seedSampleShop(
  open?: () => Promise<void>,
): Promise<{ stones: number; kept: string[] }> {
  const stones = await seedDemoCatalogue(sampleCategories, sampleStones, open);
  await undoTrials();
  await seedFiles();
  await seedOldAddresses();
  await seedHistory();
  await seedTransfers();
  await seedEnquiries();
  await seedCounts();
  return { stones, kept: [...(await seedSettings()), ...(await seedContent())] };
}

/** How many records each collection holds, by its name. */
export async function countRecords(): Promise<Record<string, number>> {
  const counts = await Promise.all(
    models.map(async (model) => [model.modelName, await model.estimatedDocumentCount()] as const),
  );
  return Object.fromEntries(counts);
}

/** A copy that lacks the named fields. */
function without<T extends object, K extends keyof T>(value: T, ...names: K[]): Omit<T, K> {
  return Object.fromEntries(Object.entries(value).filter(([name]) => !names.includes(name as K))) as Omit<T, K>;
}

/** Every sample stone as it is now, by its reference. */
async function loadSampleGems() {
  const gems = await Gem.find({ _id: demoIds }).lean();
  const known = new Map(gems.map((gem) => [gem.reference, gem]));
  return (reference: string): GemRecord => {
    const gem = known.get(reference);
    if (!gem) throw new Error(`There is no sample stone ${reference}.`);
    return gem;
  };
}

// -------------------------------------------------------------------- files

/** One file in each state of the review, none of them used by a stone. */
async function seedFiles() {
  const paper = "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 200]/Contents 4 0 R/Resources<</Font<</F1<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>>>>>>>endobj\n4 0 obj<</Length 58>>stream\nBT /F1 14 Tf 40 100 Td (SAMPLE, not a real document) Tj ET\nendstream endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n";
  const { default: sharp } = await import("sharp");
  // The two other kinds of picture that an upload may be.
  const others = (["png", "webp"] as const).map(async (type, index) => ({
    _id: id(0x31, 6 + index), kind: "photo" as const, state: "approved" as const, type,
    file: await sharp(await standInPhoto("#2e8b57", `From a ${type.toUpperCase()} file`, { shape: "Octagon" })).toFormat(type).toBuffer(),
    fileName: `sample-unused.${type}`, alt: `Unused stand-in from a ${type.toUpperCase()} file`, ...since(5),
  }));
  await putAssets([
    { _id: evidencePaper, kind: "document", state: "approved", type: "pdf", file: Buffer.from(paper), fileName: "sample-evidence.pdf", alt: null },
    { _id: id(0x31, 2), kind: "photo", state: "quarantined", file: await standInPhoto("#4f94cd", "Waiting for review", { shape: "Pear" }), fileName: "sample-waiting.jpg", alt: null, ...since(1) },
    { _id: id(0x31, 3), kind: "certificate", state: "quarantined", file: await standInReport("Waiting for review"), fileName: "sample-report-waiting.jpg", alt: null, ...since(1) },
    { _id: id(0x31, 4), kind: "photo", state: "rejected", file: await standInPhoto("#777777", "Refused"), fileName: "sample-refused.jpg", alt: null, problem: "Sample: the colours are not true.", ...since(45) },
    { _id: id(0x31, 5), kind: "photo", state: "withdrawn", file: await standInPhoto("#5b3f8c", "Withdrawn", { shape: "Round" }), fileName: "sample-withdrawn.jpg", alt: "Withdrawn stand-in", ...since(40) },
    ...(await Promise.all(others)),
    // Approving it puts it in the place of the only photograph of VG-002.
    { _id: id(0x31, 9), kind: "photo", state: "quarantined", file: await standInPhoto("#2456a0", "VG-002, to replace view 1"), fileName: "sample-replacement.jpg", alt: null, gem: id(3, 2), replaces: id(2, 2), ...since(1) },
  ]);
  // Upload stopped halfway: the record is there, the file is not.
  await putAll(Asset, [{
    _id: id(0x31, 8), kind: "photo", state: "pending", storageKey: `originals/${id(0x31, 8)}.jpg`,
    contentType: "image/jpeg", sizeBytes: 2_400_000, fileName: "sample-unfinished.jpg",
    uploadExpiresAt: moment(0, 1), ...since(0),
  }]);
}

const since = (ago: number) => ({ createdAt: moment(ago), updatedAt: moment(ago) });

// ------------------------------------------------------------ old addresses

async function seedOldAddresses() {
  const targets = [
    { scope: "gem", from: "demo-blue-stone", target: id(3, 1) },
    { scope: "gem", from: "demo-first-blue-stone", target: id(3, 1) },
    { scope: "gem", from: "demo-old-sold-garnet", target: id(3, 5) },
    { scope: "category", from: "demo-blue-stones", target: id(1, 1) },
  ] as const;
  // Restoring brings the first addresses back, so later ones lead nowhere useful.
  await Redirect.deleteMany({ target: demoIds });
  await putAll(Redirect, targets.map((redirect, index) => ({ _id: id(0x46, index + 1), ...redirect })));
}

// ------------------------------------------------------------ stock history

/** Stones whose price has changed: the first price, then each new one. */
type PriceSteps = [first: string, ...later: [price: string, ago: number, hour: number][]];
const priceHistory: Record<string, { usd?: PriceSteps; lkr?: PriceSteps }> = {
  "VG-010": { usd: ["395.00", ["365.00", 16, 11]] },
  "VG-012": { usd: ["299.00", ["275.00", 16, 11]], lkr: ["92000.00", ["86000.00", 16, 11]] },
  // An import and its undoing.
  "VG-015": { usd: ["95.00", ["99.00", 22, 11], ["95.00", 22, 15]] },
};
const mistakenSale = referenceOf("Demo Sheen Moonstone");
/** An import added it as a draft. Undoing the import archived it a day later. */
const takenBack = { reference: referenceOf("Demo Archived Unsold Zircon"), added: 9, archived: 8 };

/** The private history that such stones would have, ending at what they are now. */
async function seedHistory() {
  await InventoryEvent.deleteMany({ gem: demoIds });
  const events: Record<string, unknown>[] = [];
  const updates: Parameters<typeof Gem.collection.bulkWrite>[0][number][] = [];
  for (const gem of await Gem.find({ _id: demoIds }).sort({ _id: 1 }).lean()) {
    const steps: Pick<InventoryEventRecord, "change" | "from" | "to" | "createdAt">[] = [];
    const add = (change: InventoryEventRecord["change"], values: (string | null)[], ago: number[]) => {
      ago.forEach((days, index) => {
        steps.push({ change, from: values[index], to: values[index + 1], createdAt: moment(days, 11) });
      });
    };
    const imported = gem.reference === takenBack.reference;
    const start = imported ? moment(takenBack.added, 11) : (gem.publishedAt ?? day(1));
    for (const [change, minor] of [["usd", gem.priceUsdMinor], ["lkr", gem.priceLkrMinor]] as const) {
      if (minor === null) continue;
      const [first, ...later] = priceHistory[gem.reference]?.[change] ?? [moneyText(minor)];
      steps.push({ change, from: null, to: first, createdAt: start });
      let from = first;
      for (const [to, ago, hour] of later) {
        steps.push({ change, from, to, createdAt: moment(ago, hour) });
        from = to;
      }
    }
    if (gem.publishedAt) steps.push({ change: "publication", from: "draft", to: "published", createdAt: start });
    if (gem.publication === "archived") {
      add("publication", [gem.publishedAt ? "published" : "draft", "archived"], [takenBack.archived]);
    }
    if (gem.reference === mistakenSale) add("stock", ["available", "sold", "available"], [15, 14]);
    else if (gem.stock === "reserved") add("stock", ["available", "reserved"], [6]);
    else if (gem.stock === "sold") add("stock", ["available", "reserved", "sold"], [28, 26]);

    for (const step of steps) {
      const reason = step.from === "sold" ? "Sample reason: the buyer withdrew." : null;
      events.push({ _id: id(0x40, events.length + 1), gem: gem._id, ...step, reason, updatedAt: step.createdAt });
    }
    const last = steps.at(-1)?.createdAt ?? start;
    const moments = new Set(steps.map(({ createdAt }) => createdAt.getTime()));
    const changes = {
      revision: Math.max(1, moments.size), updatedAt: new Date(Math.max(last.getTime(), start.getTime())),
      ...(imported && { createdAt: start }),
    };
    updates.push({ updateOne: { filter: { _id: gem._id }, update: { $set: changes } } });
  }
  await putAll(InventoryEvent, events);
  await Gem.collection.bulkWrite(updates);
}

// ------------------------------------------------------------- spreadsheets

type Line = {
  reference: string;
  state: RowState;
  cells: Cells;
  /** What the line replaced, for one that was applied. */
  before?: Partial<Pick<GemRecord, "priceUsdMinor" | "priceLkrMinor">>;
  /** The revision that it left behind, when the stone has changed again since. */
  applied?: number;
  /** Said only where the line does not edit the stone that has this ID today. */
  action?: RowAction;
  /** Evidence that goes with a claim that the line changes. */
  dropped?: Partial<Record<"originEvidence" | "treatmentEvidence" | "classificationEvidence", null>>;
  warnings?: string[];
  changes?: CellChange[];
  problems?: string[];
};

/** Removes what came of trying the sample imports: two stones and any undoing. */
async function undoTrials() {
  const added = await Gem.find({ reference: { $in: ["SAMPLE-101", "SAMPLE-102"] }, name: /^Demo Imported / }).distinct("_id");
  await InventoryEvent.deleteMany({ gem: { $in: added } });
  await Gem.deleteMany({ _id: { $in: added } });
  const undone = await Transfer.find({ source: demoIds, _id: { $not: demoIds } }).distinct("_id");
  await TransferRow.deleteMany({ transfer: { $in: undone } });
  await Transfer.deleteMany({ _id: { $in: undone } });
}

/** Imports in each state, and one that was undone. Their files can be downloaded. */
async function seedTransfers() {
  const slugs = new Map((await Category.find().lean()).map(({ _id, slug }) => [String(_id), slug]));
  const sample = await loadSampleGems();
  const transfers: Record<string, unknown>[] = [];
  const rows: Record<string, unknown>[] = [];
  const files: { key: string; body: Buffer; format: TransferFormat }[] = [];

  const add = async (
    fileName: string,
    state: TransferState,
    ago: number,
    lines: Line[],
    source: string | null = null,
    hour = 11,
  ) => {
    const _id = id(0x43, transfers.length + 1);
    const format: TransferFormat = fileName.endsWith(".xlsx") ? "xlsx" : "csv";
    const storageKey = source ? null : `imports/${_id}.${format}`;
    const file = storageKey && (await sheet(storageKey, lines.map(({ cells }) => cells), format));
    if (file) files.push({ key: storageKey, body: file, format });
    for (const [index, line] of lines.entries()) {
      const { reference, state, cells, before = {}, changes = [], problems = [], warnings = [], dropped = {} } = line;
      const isNew = line.action === "add" || !/^VG-/.test(reference);
      const gem = isNew ? null : sample(reference);
      const applied = state === "applied";
      const { price_usd, price_lkr, treatment, stock } = cells;
      const rest = without(cells, "gem_id", "listing", "revision", "price_usd", "price_lkr");
      const input = {
        ...(price_usd && { priceUsd: price_usd }),
        ...(price_lkr && { priceLkr: price_lkr }),
        ...(treatment && { treatment }),
      };
      // A new stone brings all its facts, a known one only what changes.
      const fields = gem
        ? { ...toGemFields(updateGemSchema.parse(input)), ...dropped }
        : newStone(reference, { ...rest, price_usd, price_lkr }, slugs);
      const usable = state === "ready" || applied;
      const after = line.applied ?? gem?.revision ?? 0;
      const was = gem && { ...gem, ...before, revision: applied ? after - 1 : gem.revision };
      const archived = line.action === "archive";
      rows.push({
        _id: id(0x44, rows.length + 1), transfer: _id, line: index + 2, reference,
        gem: gem?._id ?? (applied ? sample(reference)._id : null),
        action: line.action ?? (gem ? "edit" : "add"), state, revision: was?.revision ?? 0,
        published: gem?.publication === "published", fields: usable && !archived ? fields : {},
        stock: (usable && stock) || null, changes, problems, warnings,
        before: was && toCells(archived ? { ...was, publication: "draft" } : was, slugs),
        undo: applied && gem ? { fields: before, stock: null } : null,
        appliedRevision: applied ? after : null,
      });
    }
    const at = moment(ago, hour);
    transfers.push({
      _id, kind: source ? "restore" : "import", state, source, fileName, format: file && format, storageKey,
      digest: sha256(file ?? `${_id}`), confirmedAt: state === "review" ? null : at,
      finishedAt: state === "done" ? at : null, createdAt: at, updatedAt: at,
    });
    return _id;
  };

  const usd = (from: string, to: string) => ({ label: "Price in USD", from, to });
  const lkr = (from: string, to: string) => ({ label: "Price in LKR", from, to });
  const exported = (reference: string, cells: Cells): Cells => ({
    gem_id: reference,
    revision: String(sample(reference).revision),
    ...cells,
  });

  // Undone the same day: both prices are again what they were.
  const undone = await add("sample-undone.csv", "done", 22, [
    { reference: "VG-015", state: "applied", applied: 2, cells: { gem_id: "VG-015", price_usd: "99.00" }, before: { priceUsdMinor: 9500 }, changes: [usd("95.00", "99.00")] },
  ]);
  await add("sample-undone.csv", "done", 22, [
    { reference: "VG-015", state: "applied", cells: { gem_id: "VG-015", price_usd: "95.00" }, before: { priceUsdMinor: 9900 }, changes: [usd("99.00", "95.00")] },
  ], undone, 15);
  // This one can still be undone.
  await add("sample-prices.csv", "done", 16, [
    { reference: "VG-010", state: "applied", cells: { gem_id: "VG-010", price_usd: "365.00" }, before: { priceUsdMinor: parseMoney("395.00")! }, changes: [usd("395.00", "365.00")] },
    { reference: "VG-012", state: "applied", cells: { gem_id: "VG-012", price_usd: "275.00", price_lkr: "86000.00" }, before: { priceUsdMinor: parseMoney("299.00")!, priceLkrMinor: parseMoney("92000.00")! }, changes: [usd("299.00", "275.00"), lkr("92000.00", "86000.00")] },
    { reference: "VG-016", state: "unchanged", cells: { gem_id: "VG-016", price_usd: "230.00" } },
  ]);
  // Confirmed, then interrupted before its line was applied.
  await add("sample-interrupted.csv", "applying", 4, [
    { reference: "VG-020", state: "ready", cells: exported("VG-020", { price_usd: "699.00" }), changes: [usd("690.00", "699.00")] },
  ]);
  // Lines of every kind that keep a file from being applied.
  await add("sample-with-problems.csv", "review", 2, [
    { reference: "VG-017", state: "ready", cells: exported("VG-017", { price_usd: "320.00" }), changes: [usd("310.00", "320.00")] },
    { reference: "VG-018", state: "conflict", cells: { gem_id: "VG-018", price_usd: "350.00", revision: "9" }, changes: [usd("355.00", "350.00")], problems: ["This stone was changed after the file was exported. Export it again."] },
    { reference: "SAMPLE STONE", state: "error", cells: { gem_id: "SAMPLE STONE", name: "Sample Stone" }, problems: ["Gem ID: Use letters, numbers and single hyphens, for example VG-001."] },
  ]);
  // Ready to be confirmed.
  await add("sample-new-stones.csv", "review", 0, [
    { reference: "SAMPLE-101", state: "ready", cells: { gem_id: "SAMPLE-101", category: "demo-sapphires", name: "Demo Imported Sapphire", gem_type: "Sapphire", weight_ct: "1.27", colour: "Blue", price_usd: "410.00", price_lkr: "128000.00" }, changes: [{ label: "Name", from: "", to: "Demo Imported Sapphire" }, usd("", "410.00"), lkr("", "128000.00")] },
    { reference: "SAMPLE-102", state: "ready", cells: { gem_id: "SAMPLE-102", category: "demo-garnets", name: "Demo Imported Garnet", gem_type: "Garnet", price_usd: "88.00", price_lkr: "27500.00" }, changes: [{ label: "Name", from: "", to: "Demo Imported Garnet" }, usd("", "88.00"), lkr("", "27500.00")] },
  ]);

  // From Excel. It added a stone by mistake, so undoing it archived the stone.
  const { reference: mistake, added, archived } = takenBack;
  const its = toCells(sample(mistake), slugs);
  const facts = { category: its.category, name: its.name, gem_type: its.gem_type, weight_ct: its.weight_ct, colour: its.colour, price_usd: its.price_usd, price_lkr: its.price_lkr };
  const mistaken = await add("sample-added-by-mistake.xlsx", "done", added, [
    { reference: mistake, state: "applied", action: "add", applied: 1, cells: { gem_id: mistake, ...facts }, changes: [{ label: "Name", from: "", to: its.name! }, usd("", its.price_usd!), lkr("", its.price_lkr!)] },
  ]);
  await add("sample-added-by-mistake.xlsx", "done", archived, [
    { reference: mistake, state: "applied", action: "archive", cells: {} },
  ], mistaken);
  // Also ready to be confirmed. It reserves one stone, and corrects a claim that had proof.
  const treated = referenceOf("Demo Pink Orange Sapphire");
  await add("sample-stock-and-treatment.xlsx", "review", 1, [
    { reference: "VG-030", state: "ready", cells: exported("VG-030", { stock: "reserved" }), changes: [{ label: "Availability", from: "available", to: "reserved" }] },
    { reference: treated, state: "ready", cells: exported(treated, { treatment: "heated" }), dropped: { treatmentEvidence: null }, changes: [{ label: "Treatment", from: "none", to: "heated" }], warnings: ["The recorded evidence for “treatment” belongs to the old value and is removed."] },
  ]);

  // The names go first here too. See `putAssets`.
  await putAll(Transfer, transfers);
  await TransferRow.deleteMany({ transfer: demoIds });
  await putAll(TransferRow, rows);
  await sideBySide(files, ({ key, body, format }) => storeFile(key, body, contentTypes[format]));
}

/** An Excel file holds the time it was made. One with the same lines stays as it is. */
async function sheet(key: string, lines: Cells[], format: TransferFormat): Promise<Buffer> {
  const file = await writeTransferFile(lines, format);
  if (format === "csv") return file;
  const stored = await readFile(key);
  const content = async (body: Buffer) => JSON.stringify(await readTransferFile(body).catch(() => null));
  return stored && (await content(stored)) === (await content(file)) ? stored : file;
}

/** The fields that an import would fill for a stone it adds. */
function newStone(reference: string, cells: Cells, slugs: ReadonlyMap<string, string>) {
  const category = [...slugs].find(([, slug]) => slug === cells.category)?.[0];
  const parsed = createGemSchema.safeParse({
    reference, name: cells.name, slug: suggestSlug(cells.name ?? "", reference),
    category, type: cells.gem_type, carats: cells.weight_ct, colour: cells.colour,
    priceUsd: cells.price_usd, priceLkr: cells.price_lkr,
  });
  return parsed.success ? toGemFields(parsed.data) : {};
}

// ----------------------------------------------------------------- requests

type Request = {
  ago: number;
  from: Person;
  text: string;
  /** Later states, each with the days and hours after the request. */
  steps?: [to: EnquiryState, afterHours: number][];
  /** Days from today. */
  followUp?: number;
  notes?: string[];
  erased?: ErasureReason;
} & (
  | { kind: "contact"; subject: string }
  | { kind: "quotation"; gem: string; currency: Currency; offer?: string; listed?: string }
);

/** Numbers are kept free for fiction, or cannot exist, like the Sri Lankan one. */
const people = {
  amara: { name: "Amara Sample", email: "amara@example.com", country: "LK", phone: "+94 00 000 0001", method: "whatsapp" },
  ben: { name: "Ben Example", email: "ben.example@example.com", country: "GB", phone: "+44 7700 900123", method: "email" },
  chloe: { name: "Chloé Muster", email: "chloe@example.com", country: "FR", phone: "+33 1 99 00 12 34", method: "phone" },
  dana: { name: "Dana Placeholder", email: "dana@example.com", country: "US", phone: "+1 202 555 0143", method: "email" },
  emre: { name: "Emre Test", email: "emre@example.com", country: "AU", phone: "+61 491 570 156", method: "whatsapp" },
  // The longest name and address that the forms accept.
  long: { name: `Maximiliana ${"Sample".repeat(14)}`, email: `${"long.name.".repeat(6)}x@${"sub.".repeat(10)}example.com`, country: "GB", phone: "+44 7700 900456", method: "email" },
} as const;
type Person = keyof typeof people;

const requests: Request[] = [
  // Nobody has looked at these yet.
  { kind: "quotation", ago: 0, from: "amara", gem: "VG-001", currency: "LKR", offer: "250000", text: "Sample request. Is a better price possible?" },
  { kind: "quotation", ago: 0, from: "ben", gem: "VG-014", currency: "USD", text: "" },
  { kind: "quotation", ago: 1, from: "long", gem: referenceOf("Demo Violet Spinel with a Name That Goes On for as Long as the Editor Allows, to Show How It Breaks on a Small Phone"), currency: "USD", offer: "1500", text: `Sample request with a long text.\n\n${"This sentence only fills the space that a visitor may use. ".repeat(30)}` },
  { kind: "contact", ago: 0, from: "chloe", subject: "Sample question about sizes", text: "Sample message. Do you have rounds of the same size?" },
  { kind: "contact", ago: 2, from: "long", subject: `Sample subject ${"that goes on ".repeat(10)}`.trim(), text: "Sample message with a very long subject." },
  // Answered, with the next step overdue, due today, tomorrow and later.
  { kind: "quotation", ago: 9, from: "dana", gem: "VG-022", currency: "USD", offer: "400", text: "Sample request.", steps: [["contacted", 5]], followUp: -3, notes: ["Sample note: asked for the size of the ring."] },
  { kind: "quotation", ago: 6, from: "emre", gem: "VG-001", currency: "USD", offer: "800", text: "Sample request.", steps: [["contacted", 20], ["quoted", 44]], followUp: 0, notes: ["Sample note: sent more photographs.", "Sample note: offered 830."] },
  { kind: "quotation", ago: 5, from: "amara", gem: referenceOf("Demo Oiled Emerald"), currency: "LKR", text: "Sample request.", steps: [["contacted", 70]], followUp: 1 },
  { kind: "quotation", ago: 12, from: "ben", gem: referenceOf("Demo Colour Change Garnet"), currency: "USD", offer: "1100", text: "Sample request. Please hold it for me.", steps: [["contacted", 3], ["quoted", 26]], followUp: 7, notes: ["Sample note: reserved until next week."] },
  { kind: "contact", ago: 4, from: "dana", subject: "Sample question about a visit", text: "Sample message.", steps: [["replied", 8]], followUp: -1 },
  { kind: "contact", ago: 7, from: "emre", subject: "Sample question about reports", text: "Sample message.", steps: [["replied", 30]] },
  // Finished, one way or the other.
  { kind: "quotation", ago: 30, from: "chloe", gem: referenceOf("Demo Sold Sapphire"), currency: "USD", offer: "2500", text: "Sample request.", steps: [["contacted", 2], ["quoted", 25], ["won", 96]], notes: ["Sample note: the final price stays between us."] },
  { kind: "quotation", ago: 33, from: "amara", gem: referenceOf("Demo Sold Spinel"), currency: "LKR", text: "Sample request.", steps: [["contacted", 12], ["won", 160]] },
  { kind: "quotation", ago: 29, from: "ben", gem: "VG-005", currency: "USD", text: "Sample request.", steps: [["contacted", 1], ["quoted", 2], ["won", 60]] },
  { kind: "quotation", ago: 24, from: "dana", gem: "VG-010", currency: "USD", listed: "395.00", offer: "300", text: "Sample request, sent before the price changed.", steps: [["contacted", 28], ["lost", 80]] },
  { kind: "quotation", ago: 40, from: "emre", gem: "VG-026", currency: "USD", offer: "100", text: "Sample request.", steps: [["lost", 15]] },
  // Marked as lost by mistake, then taken up again.
  { kind: "quotation", ago: 17, from: "chloe", gem: "VG-008", currency: "USD", text: "Sample request.", steps: [["contacted", 6], ["lost", 30], ["contacted", 31]], followUp: 3 },
  { kind: "contact", ago: 21, from: "ben", subject: "Sample question about a stone that is not listed", text: "Sample message.", steps: [["replied", 4], ["closed", 50]] },
  { kind: "contact", ago: 35, from: "amara", subject: "Sample advertising", text: "Sample message that needs no answer.", steps: [["closed", 9]] },
  ...Array.from({ length: 12 }, (_, index): Request => ({
    kind: "quotation", ago: 45 + index * 9, from: (["amara", "ben", "chloe", "dana", "emre"] as const)[index % 5],
    gem: `VG-${String(11 + index * 2).padStart(3, "0")}`, currency: index % 2 ? "LKR" : "USD",
    text: "Sample request from earlier months.",
    steps: index % 3 === 0 ? [["contacted", 4 + index * 7], ["won", 200]] : [["contacted", 4 + index * 7], ["lost", 220]],
  })),
  // Older than the retention period in the sample settings.
  { kind: "contact", ago: 800, from: "dana", subject: "Sample message from long ago", text: "Sample message.", steps: [["replied", 10], ["closed", 40]] },
  { kind: "contact", ago: 770, from: "emre", subject: "Another sample message from long ago", text: "Sample message.", steps: [["replied", 60]] },
  // Their personal details were removed. Each reason once.
  { kind: "quotation", ago: 70, from: "ben", gem: "VG-009", currency: "USD", offer: "400", text: "Sample request.", steps: [["contacted", 5], ["lost", 90]], erased: "requested" },
  { kind: "contact", ago: 44, from: "long", subject: "Sample", text: "Sample.", steps: [["closed", 3]], erased: "unwanted" },
  { kind: "contact", ago: 900, from: "chloe", subject: "Sample", text: "Sample.", steps: [["replied", 9]], erased: "retention" },
];

/** The site draws references at random. These are fixed, in the same letters. */
const SYMBOLS = "23456789BCDFGHJKMNPQRSTVWXYZ";
const referenceNumber = (kind: EnquiryKind, index: number) =>
  `${kind === "quotation" ? "Q" : "M"}-SMPR-22${SYMBOLS[Math.floor(index / SYMBOLS.length)]}${SYMBOLS[index % SYMBOLS.length]}`;

async function seedEnquiries() {
  const today = sriLankanDay(new Date());
  const sample = await loadSampleGems();
  const asked = new Set(requests.flatMap((request) => (request.kind === "quotation" ? request.gem : [])));
  const seen = new Map(await Promise.all([...asked].map(async (reference) => {
    const gem = sample(reference);
    const shown = toPublicGem(gem, await loadRelations(gem), { soldPriceDisplay: "show-last-listed" });
    return [reference, { gem, shown }] as const;
  })));
  const quotes = new Map<string, number>();
  const saved: Record<string, unknown>[] = [];
  const removals: Record<string, unknown>[] = [];
  for (const [index, request] of requests.entries()) {
    const { kind, ago, from, text, steps = [], followUp, notes = [], erased } = request;
    const { name, email, country, phone, method } = people[from];
    const _id = id(0x41, index + 1);
    const at = moment(ago, 9);
    const after = (hours: number) => new Date(Math.min(at.getTime() + hours * 3_600_000, Date.now()));
    const submissionKey = sha256(_id).slice(0, 32);
    const sent = { submissionKey, website: "" as const, name, email, message: text };

    let details: Record<string, unknown>;
    if (request.kind === "contact") {
      const input = without(contactSchema.parse({ ...sent, subject: request.subject }), "submissionKey");
      details = { ...without(input, "website"), fingerprint: sha256(JSON.stringify([kind, input])) };
    } else {
      const { gem, shown } = seen.get(request.gem)!;
      const { currency, listed, offer } = request;
      const listedMinor = listed ? parseMoney(listed) : shown?.prices?.[currency];
      if (!shown || !listedMinor) throw new Error(`${request.gem} has no price to ask about.`);
      const parsed = quotationSchema.parse({
        ...sent, reference: gem.reference, currency, seenPriceMinor: listedMinor,
        country, contactMethod: method, phone, offer: offer ?? "",
      });
      const input = without(parsed, "submissionKey");
      const { reference, slug, name: gemName, type, caratMilli, colour, shape, origin, treatment, classification } = shown;
      details = {
        name: input.name, email: input.email, country, phone: input.phone, contactMethod: method,
        message: input.message || null, fingerprint: sha256(JSON.stringify([kind, input])),
        quote: {
          gem: gem._id, gemRevision: gem.revision, currency, listedMinor, offerMinor: input.offer,
          reference, slug, name: gemName, type, caratMilli, colour, shape, origin, treatment, classification,
        },
      };
      quotes.set(gem.reference, (quotes.get(gem.reference) ?? 0) + 1);
    }

    const states: EnquiryState[] = ["new", ...steps.map(([to]) => to)];
    const history = steps.map(([to, hours], step) => ({ from: states[step], to, at: after(hours) }));
    const last = history.at(-1)?.at ?? at;
    // The period in the settings is 24 months, so such a removal is recent.
    const removal = erased === "retention" ? moment(8) : new Date(Math.min(last.getTime() + 5 * DAY, Date.now()));
    const removedAt = erased ? removal : null;
    saved.push({
      _id, kind, reference: referenceNumber(kind, index), submissionKey, ...details,
      state: states.at(-1), history,
      firstContactAt: history.find(({ to }) => answeredStates.includes(to))?.at ?? null,
      followUpOn: followUp === undefined ? null : addDays(today, followUp),
      notes: notes.map((note, step) => ({ text: note, at: new Date(Math.min(last.getTime() + step * 3_600_000, Date.now())) })),
      revision: 1 + steps.length + (followUp === undefined ? 0 : 1),
      createdAt: at, updatedAt: last,
      // What is left after a removal, as in `src/server/admin/privacy.ts`.
      ...(erased && {
        name: ERASED, email: ERASED, message: null, subject: null, country: null, phone: null,
        contactMethod: null, notes: [], submissionKey: `erased:${_id}`, fingerprint: `erased:${_id}`,
        revision: 2 + steps.length, erasedAt: removedAt, updatedAt: removedAt,
      }),
    });
    if (erased) {
      removals.push({ _id: id(0x45, removals.length + 1), subject: "enquiry", reference: referenceNumber(kind, index), reason: erased, createdAt: removedAt, updatedAt: removedAt });
    }
  }
  // The earlier versions of the testimonials. See `first` in `sample-content.ts`.
  removals.push({ _id: id(0x45, removals.length + 1), subject: "testimonials", reason: "requested", createdAt: moment(42), updatedAt: moment(42) });
  await putAll(Enquiry, saved);
  await putAll(PrivacyEvent, removals);
  // The stones were put back a moment ago, with a count of none.
  await Gem.collection.bulkWrite(
    [...quotes].map(([reference, quotationCount]) => ({
      updateOne: { filter: { reference }, update: { $set: { quotationCount } } },
    })),
  );
}

// ------------------------------------------------------------------- counts

const COUNTED_DAYS = 75;

/** Daily totals under "test", as every visit on this computer is counted. */
async function seedCounts() {
  const today = sriLankanDay(new Date());
  const [gems, categories] = await Promise.all([
    Gem.find({ _id: demoIds, publication: "published" }).sort({ _id: 1 }).select({ _id: 1 }).lean(),
    Category.find({ _id: demoIds, active: true }).sort({ _id: 1 }).select({ _id: 1 }).lean(),
  ]);
  /** Falls from the first to the last, and most readings are good. */
  const weight = (index: number, length: number) => Math.round(24 * (1 - index / length) ** 3);
  const speeds = vitals.flatMap((vital) =>
    visitDevices.flatMap((device) =>
      ratings.map((rating, index) => ({ kind: "vital" as CountKind, key: `${vital}:${device}:${rating}`, usual: [40, 9, 3][index] })),
    ),
  );
  const keys = [
    ...gems.map(({ _id }, index) => ({ kind: "gem" as CountKind, key: String(_id), usual: weight(index, gems.length) })),
    ...categories.map(({ _id }, index) => ({ kind: "category" as CountKind, key: String(_id), usual: weight(index, categories.length) })),
    ...speeds,
  ];
  const totals = [];
  for (let ago = 0; ago < COUNTED_DAYS; ago++) {
    const date = addDays(today, -ago);
    for (const [index, { kind, key, usual }] of keys.entries()) {
      // The same on every run, but not the same every day.
      const count = Math.floor((usual * (60 + ((ago * 37 + index * 53) % 80))) / 100);
      if (count) totals.push({ _id: `test:${date}:${kind}:${key}`, source: "test", day: date, kind, key, count });
    }
  }
  await DailyCount.deleteMany({ source: "test", key: { $in: keys.map(({ key }) => key) } });
  await DailyCount.insertMany(totals);
}

// ------------------------------------------------------- settings and texts

/** Records made here keep this date, so anything else is somebody's own work. */
const madeHere = (record: { createdAt: Date } | null) =>
  !record || record.createdAt.getTime() === day(1).getTime();

async function seedSettings(): Promise<string[]> {
  if (!madeHere(await StoreSettingsModel.findById(SETTINGS_ID).lean())) return ["settings"];
  await putAll(StoreSettingsModel, [{
    _id: SETTINGS_ID, ...defaultStoreSettings, enquiryRetention: "24-months",
    // Two of the five are confirmed, so that both cases show.
    confirmedAt: { defaultCurrency: moment(50), enquiryRetention: moment(50) }, revision: 3, updatedAt: moment(50),
  }]);
  return [];
}

async function seedContent(): Promise<string[]> {
  const kept: string[] = [];
  const present = new Map((await Content.find().lean()).map((record) => [record._id, record]));
  const contents: Record<string, unknown>[] = [];
  const history: Record<string, unknown>[] = [];
  for (const [place, key] of (Object.keys(contentHistory) as ContentKey[]).entries()) {
    if (!madeHere(present.get(key) ?? null)) {
      kept.push(key);
      continue;
    }
    const { steps, first = 1 } = contentHistory[key];
    let draft: AnyContent = startingContent[key];
    let published: AnyContent | null = null;
    let publishedAt: Date | null = null;
    let at = day(1);
    const versions = new Map<number, AnyContent>();
    for (const [index, step] of steps.entries()) {
      at = moment(step.ago, 10 + index / 10);
      const revision = first + index;
      let changes: string[] = [];
      if (step.action === "published") {
        const problems = contentProblems(key, draft);
        if (problems.length) throw new Error(`The sample “${key}” is not fit to publish: ${problems[0].message}`);
        changes = changedFields(published, draft);
        [published, publishedAt] = [draft, at];
      } else if (step.action === "withdrawn") {
        published = null;
      } else {
        const next = "values" in step ? contentSchemas[key].parse(step.values) : versions.get(step.from)!;
        changes = changedFields(draft, next);
        draft = next;
      }
      versions.set(revision, draft);
      history.push({
        _id: id(0x42, place * 20 + index + 1), key, revision, action: step.action, author: "Administrator",
        changes, restoredFrom: "from" in step ? step.from : null, values: draft, createdAt: at, updatedAt: at,
      });
    }
    contents.push({ _id: key, draft, published, publishedAt, revision: first + steps.length - 1, updatedAt: at });
  }
  await ContentVersion.deleteMany({ key: { $in: contents.map(({ _id }) => _id as ContentKey) } });
  await putAll(ContentVersion, history);
  await putAll(Content, contents);
  return kept;
}
