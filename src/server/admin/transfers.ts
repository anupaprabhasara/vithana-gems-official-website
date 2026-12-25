import "server-only";
import { createHash } from "node:crypto";
import mongoose, { type Types } from "mongoose";
import { formatMeasure, stockStates, type StockState } from "@/lib/gem";
import { suggestSlug } from "@/lib/gem-form";
import {
  createGemSchema,
  objectIdSchema,
  referenceSchema,
  toGemFields,
  updateGemSchema,
} from "@/lib/gem-input";
import { gemListSchema, type GemListQuery } from "@/lib/gem-list";
import { moneyText } from "@/lib/money";
import {
  canConfirm,
  CLEAR,
  columnByKey,
  columns,
  MAX_TRANSFER_ROWS,
  rowStates,
  SHEET_NAME,
  type CellChange,
  type Cells,
  type ColumnKey,
  type RowState,
  type TransferFormat,
  type TransferRowView,
  type TransferView,
} from "@/lib/transfer";
import { connectDatabase } from "../database";
import { assetIds } from "../gems";
import { readFile, removeFile, writeFile } from "../media/storage";
import { Asset, type AssetRecord } from "../models/asset";
import { Category, type CategoryRecord } from "../models/category";
import { Gem, type GemRecord } from "../models/gem";
import { Redirect } from "../models/redirect";
import {
  Transfer,
  TransferRow,
  type TransferRecord,
  type TransferRowRecord,
} from "../models/transfer";
import { InventoryError, parse, refuse } from "../operations";
import type { GemRelations } from "../public-gem";
import { getServerSettings } from "../settings";
import {
  contentTypes,
  readTransferFile,
  writeTransferFile,
  type FileRow,
  type TransferFile,
} from "../spreadsheet/file";
import { requireAdmin } from "./access";
import { gemListFilter } from "./gem-views";
import { applyPlannedChange, dropOldEvidence, plannedProblems } from "./gems";

// An import is read once, checked against the stones as they are, and stored
// line by line. Only those stored lines are ever applied, each in a transaction
// of its own together with its result. It can therefore stop anywhere, and
// going on neither repeats nor skips a line.

const ROWS_PER_PAGE = 100;
/** One call applies this many lines, or fewer when they take long. */
const BATCH = 20;
const BATCH_MS = 5_000;
const UNDO_REASON = "A spreadsheet import was undone.";

type GemLike = Omit<GemRecord, "_id" | "createdAt" | "updatedAt">;
type NewRow = Omit<TransferRowRecord, "_id" | "transfer">;

const sha256 = (data: Buffer | string) => createHash("sha256").update(data).digest("hex");
const same = (one: unknown, other: unknown) =>
  JSON.stringify(one ?? null) === JSON.stringify(other ?? null);

// ---------------------------------------------------------------- export

/** The gems that the administrator's list would show, all pages together. */
export async function exportGems(
  input: GemListQuery,
  format: TransferFormat,
): Promise<TransferFile> {
  await requireAdmin();
  const filter = gemListFilter(parse(gemListSchema, input));
  await connectDatabase();
  const [gems, categories] = await Promise.all([
    Gem.find(filter).sort({ reference: 1 }).lean(),
    Category.find().lean(),
  ]);
  const slugs = slugsOf(categories);
  return {
    body: await writeTransferFile(
      gems.map((gem) => toCells(gem, slugs)),
      format,
    ),
    contentType: contentTypes[format],
    name: `vithana-stones-${new Date().toISOString().slice(0, 10)}.${format}`,
  };
}

/** An empty file with the column names and, in Excel, a sheet that explains them. */
export async function transferTemplate(format: TransferFormat): Promise<TransferFile> {
  await requireAdmin();
  await connectDatabase();
  const categories = await Category.find().sort({ order: 1, _id: 1 }).lean();
  const guide = [
    ["Column", "What to enter"],
    ...columns.map(({ key, hint }) => [key, hint]),
    [],
    ["Blank cell", "Leaves the value as it is."],
    [CLEAR, "Empties the value, where that is allowed."],
    ["Size", `Up to ${MAX_TRANSFER_ROWS} stones in one file, on the sheet “${SHEET_NAME}”.`],
    [],
    ["Category", "Name"],
    ...categories.map(({ slug, name }) => [slug, name]),
  ];
  return {
    body: await writeTransferFile([], format, guide),
    contentType: contentTypes[format],
    name: `vithana-stones-template.${format}`,
  };
}

const slugsOf = (categories: CategoryRecord[]) =>
  new Map(categories.map(({ _id, slug }) => [String(_id), slug]));

/** Private evidence, notes and storage names have no column, so they stay here. */
function toCells(gem: GemLike, slugs: ReadonlyMap<string, string>): Cells {
  const measure = (units: number | null) => (units === null ? "" : formatMeasure(units));
  const money = (minor: number | null) => (minor === null ? "" : moneyText(minor));
  const id = (value: unknown) => (value ? String(value) : "");
  return {
    gem_id: gem.reference,
    category: slugs.get(String(gem.category)) ?? "",
    name: gem.name,
    gem_type: gem.type ?? "",
    weight_ct: measure(gem.caratMilli),
    length_mm: measure(gem.lengthMicron),
    width_mm: measure(gem.widthMicron),
    depth_mm: measure(gem.depthMicron),
    colour: gem.colour ?? "",
    shape: gem.shape ?? "",
    cut: gem.cut ?? "",
    clarity: gem.clarity ?? "",
    transparency: gem.transparency ?? "",
    origin: gem.origin ?? "",
    treatment: gem.treatment ?? "",
    treatment_details: gem.treatmentNote ?? "",
    natural_or_synthetic: gem.classification ?? "",
    laboratory: gem.lab ?? "",
    report_number: gem.reportNumber ?? "",
    price_usd: money(gem.priceUsdMinor),
    price_lkr: money(gem.priceLkrMinor),
    stock: gem.stock,
    description: gem.description ?? "",
    featured: gem.featured ? "yes" : "no",
    photo_ids: gem.gallery.map(String).join(" "),
    cover_photo_id: id(gem.cover),
    report_id: id(gem.reportAsset),
    listing: gem.publication,
    revision: String(gem.revision),
  };
}

// ---------------------------------------------------------------- review

/** Which field of the gem editor each column fills. */
const inputFields = {
  category: "category",
  name: "name",
  gem_type: "type",
  weight_ct: "carats",
  length_mm: "lengthMm",
  width_mm: "widthMm",
  depth_mm: "depthMm",
  colour: "colour",
  shape: "shape",
  cut: "cut",
  clarity: "clarity",
  transparency: "transparency",
  origin: "origin",
  treatment: "treatment",
  treatment_details: "treatmentNote",
  natural_or_synthetic: "classification",
  laboratory: "lab",
  report_number: "reportNumber",
  price_usd: "priceUsd",
  price_lkr: "priceLkr",
  description: "description",
  featured: "featured",
  photo_ids: "gallery",
  cover_photo_id: "cover",
  report_id: "reportAsset",
} as const satisfies Partial<Record<ColumnKey, string>>;
const inputColumns = Object.entries(inputFields) as [keyof typeof inputFields, string][];
const labelOf = (key: string) => columnByKey.get(key)?.label ?? key;
const labelOfField = new Map(inputColumns.map(([key, field]) => [field, labelOf(key)]));

const evidenceLabels = {
  originEvidence: "origin",
  treatmentEvidence: "treatment",
  classificationEvidence: "natural or synthetic",
} as const;

/** However it is typed: "[Clear]" must never be saved as a word. */
const isClear = (text: string | undefined) => text?.toLowerCase() === CLEAR;
const idsIn = (text: string) => text.split(/[\s,;]+/).filter(Boolean);

/** Everything the lines refer to, loaded once. */
type Known = {
  gems: Map<string, GemRecord>;
  categories: CategoryRecord[];
  slugs: Map<string, string>;
  assets: Map<string, AssetRecord>;
  /** Web addresses that a new stone may not take. */
  taken: Set<string>;
  range: Awaited<ReturnType<typeof getServerSettings>>["launchInventory"];
};

async function loadKnown(
  gems: GemRecord[],
  moreAssets: string[],
  newSlugs: string[],
): Promise<Known> {
  const ids = gems.flatMap((gem) => {
    const { photos, others } = assetIds(gem);
    return [...photos, ...others].map(String);
  });
  const wanted = [...new Set([...ids, ...moreAssets])].filter(
    (id) => objectIdSchema.safeParse(id).success,
  );
  const [categories, assets, used, retired, settings] = await Promise.all([
    Category.find().lean(),
    Asset.find({ _id: { $in: wanted } }).lean(),
    Gem.find({ slug: { $in: newSlugs } }).select({ slug: 1 }).lean(),
    Redirect.find({ scope: "gem", from: { $in: newSlugs } }).lean(),
    getServerSettings(),
  ]);
  return {
    gems: new Map(gems.map((gem) => [gem.reference, gem])),
    categories,
    slugs: slugsOf(categories),
    assets: new Map(assets.map((asset) => [String(asset._id), asset])),
    taken: new Set([...used.map(({ slug }) => slug), ...retired.map(({ from }) => from)]),
    range: settings.launchInventory,
  };
}

function relationsOf(gem: GemRecord, known: Known): GemRelations {
  const { photos, others } = assetIds(gem);
  return {
    category:
      known.categories.find(({ _id }) => String(_id) === String(gem.category)) ?? null,
    assets: [...photos, ...others].flatMap((id) => known.assets.get(String(id)) ?? []),
  };
}

/** The columns that differ, as the owner would read them. */
function changesBetween(before: Cells | null, after: Cells): CellChange[] {
  return columns.flatMap(({ key, label }) => {
    if (key === "gem_id" || key === "listing" || key === "revision") return [];
    const [from, to] = [before?.[key] ?? "", after[key] ?? ""];
    return from === to ? [] : [{ label, from, to }];
  });
}

/** Turns cells into the gem editor's input. Blank cells stay out of it. */
function toInput(cells: Cells, known: Known) {
  const problems: string[] = [];
  const input: Record<string, unknown> = {};
  for (const { key, label, ...column } of columns) {
    if (isClear(cells[key]) && !("clearable" in column)) {
      problems.push(`${label}: this cannot be cleared.`);
    }
  }
  for (const [key, field] of inputColumns) {
    const text = cells[key];
    if (!text) continue;
    if (isClear(text)) {
      input[field] = field === "gallery" ? [] : null;
      if (field === "gallery") input.cover ??= null;
    } else if (key === "category") {
      const wanted = text.toLowerCase();
      const category = known.categories.find(({ slug }) => slug === wanted);
      if (category) input.category = String(category._id);
      else problems.push(`Category: there is no category with the address “${text}”.`);
    } else if (key === "featured") {
      const answer = text.toLowerCase();
      if (answer === "yes" || answer === "no") input.featured = answer === "yes";
      else problems.push("Featured: enter yes or no.");
    } else if (key === "photo_ids") {
      input.gallery = idsIn(text.toLowerCase());
    } else if (
      ["transparency", "treatment", "natural_or_synthetic", "cover_photo_id", "report_id"].includes(key)
    ) {
      input[field] = text.toLowerCase();
    } else {
      input[field] = text;
    }
  }
  let stock: StockState | null = null;
  if (cells.stock && !isClear(cells.stock)) {
    stock = stockStates.find((state) => state === cells.stock!.toLowerCase()) ?? null;
    if (!stock) problems.push(`Availability: enter ${stockStates.join(", ")}.`);
  }
  return { input, stock, problems };
}

/** What a new stone holds before the file fills it. */
const blankGem = (reference: string): GemLike => ({
  reference,
  slug: "",
  category: null,
  name: "",
  description: null,
  type: null,
  caratMilli: null,
  lengthMicron: null,
  widthMicron: null,
  depthMicron: null,
  colour: null,
  shape: null,
  cut: null,
  clarity: null,
  transparency: null,
  origin: null,
  treatment: null,
  treatmentNote: null,
  classification: null,
  originEvidence: null,
  treatmentEvidence: null,
  classificationEvidence: null,
  lab: null,
  reportNumber: null,
  reportAsset: null,
  gallery: [],
  cover: null,
  featured: false,
  priceUsdMinor: null,
  priceLkrMinor: null,
  publication: "draft",
  publishedAt: null,
  stock: "available",
  quotationCount: 0,
  revision: 1,
});

/** Judges one line against the stone as it is now. Changes nothing. */
function reviewLine({ line, cells }: FileRow, known: Known, repeated: ReadonlySet<string>): NewRow {
  const parsed = referenceSchema.safeParse(cells.gem_id ?? "");
  const reference = parsed.success ? parsed.data : (cells.gem_id ?? "").slice(0, 80);
  const gem = parsed.success ? (known.gems.get(reference) ?? null) : null;
  const before = gem && toCells(gem, known.slugs);
  const row: NewRow = {
    line,
    reference,
    gem: gem?._id ?? null,
    action: gem ? "edit" : "add",
    state: "error",
    revision: gem?.revision ?? 0,
    published: gem?.publication === "published",
    fields: {},
    stock: null,
    changes: [],
    problems: [],
    warnings: [],
    before,
    undo: null,
    appliedRevision: null,
  };
  const failed = (...problems: string[]): NewRow => ({ ...row, problems });
  if (!parsed.success) {
    return failed(
      cells.gem_id ? `Gem ID: ${parsed.error.issues[0].message}.` : "Gem ID: this is required.",
    );
  }
  if (repeated.has(reference)) return failed(`${reference} is in this file more than once.`);

  const { input, stock, problems } = toInput(cells, known);
  if (!gem) {
    if (cells.revision) {
      problems.push(
        "No stone has this ID. Check the ID, or empty the revision to add a new stone.",
      );
    }
    if (cells.listing && cells.listing.toLowerCase() !== "draft") {
      problems.push("Listing: a new stone starts as a draft. Leave this blank.");
    }
    input.reference = reference;
    input.name ??= "";
    input.slug = suggestSlug(String(input.name), reference);
    if (known.taken.has(String(input.slug))) {
      problems.push("The web address made from this name and ID is already in use.");
    }
    const [first] = (input.gallery as string[] | undefined) ?? [];
    if (first && input.cover === undefined) input.cover = first;
  }
  const checked = (gem ? updateGemSchema : createGemSchema).safeParse(input);
  if (!checked.success) {
    for (const { path, message } of checked.error.issues) {
      const label = labelOfField.get(String(path[0]));
      problems.push(label ? `${label}: ${message}` : message);
    }
  }
  if (problems.length || !checked.success) return failed(...new Set(problems));

  const base = gem ?? (blankGem(reference) as GemRecord);
  let fields = toGemFields(checked.data);
  if (gem) {
    fields = Object.fromEntries(
      Object.entries(fields).filter(([key, value]) => !same(gem[key as keyof GemRecord], value)),
    );
    fields = dropOldEvidence(gem, fields);
  }
  const newStock = stock && stock !== base.stock ? stock : null;
  const after = { ...base, ...fields, stock: newStock ?? base.stock } as GemRecord;
  const listing = cells.listing?.toLowerCase();
  const outdated = gem !== null && Boolean(cells.revision) && cells.revision !== String(gem.revision);
  if (gem && !outdated && listing && listing !== gem.publication) {
    return failed(`Listing: this stone is ${gem.publication}. Change that in the editor.`);
  }
  if (gem && !Object.keys(fields).length && !newStock) return { ...row, state: "unchanged" };

  const change = {
    ...row,
    fields,
    stock: newStock,
    changes: changesBetween(before, toCells(after, known.slugs)),
  };
  if (outdated) {
    return {
      ...change,
      state: "conflict",
      problems: ["This stone was changed after the file was exported. Export it again."],
    };
  }

  // An import may only add files that the owner has approved.
  const held = new Set(gem ? [...gem.gallery, gem.reportAsset].map(String) : []);
  const unapproved = (id: unknown, kind: AssetRecord["kind"]) => {
    const asset = known.assets.get(String(id));
    return !held.has(String(id)) && !(asset?.kind === kind && asset.state === "approved");
  };
  const wrong = [
    ...after.gallery
      .filter((id) => unapproved(id, "photo"))
      .map((id) => `Photographs: ${id} is not an approved photograph.`),
    ...(after.reportAsset && unapproved(after.reportAsset, "certificate")
      ? [`Report for visitors: ${after.reportAsset} is not an approved report.`]
      : []),
  ];
  const rules = wrong.length
    ? wrong
    : plannedProblems(gem, after, relationsOf(after, known), known.range).map(
        ({ message }) => message,
      );
  if (rules.length) return { ...change, state: "error", problems: rules };
  const warnings = Object.entries(evidenceLabels)
    .filter(([key]) => gem?.[key as keyof typeof evidenceLabels] && fields[key as never] === null)
    .map(([, label]) => `The recorded evidence for “${label}” belongs to the old value and is removed.`);
  return { ...change, state: "ready", warnings };
}

/** Reads and checks a file, and keeps it for the review. No stone is changed. */
export async function createImport(file: Buffer, fileName: string): Promise<string> {
  await requireAdmin();
  const { format, rows } = await readTransferFile(file);
  await connectDatabase();

  const references = rows.map(({ cells }) => referenceSchema.safeParse(cells.gem_id ?? "").data);
  const repeated = new Set(
    references.filter((item, index) => item && references.indexOf(item) !== index) as string[],
  );
  const found = references.filter((item) => item !== undefined);
  const gems = await Gem.find({ reference: { $in: found } }).lean();
  const known = await loadKnown(
    gems,
    rows.flatMap(({ cells }) =>
      idsIn(
        [cells.photo_ids, cells.cover_photo_id, cells.report_id].join(" ").toLowerCase(),
      ),
    ),
    rows.map(({ cells }, index) => suggestSlug(cells.name ?? "", references[index] ?? "")),
  );
  const reviewed = rows.map((row) => reviewLine(row, known, repeated));

  const _id = new mongoose.Types.ObjectId();
  const storageKey = `imports/${_id}.${format}`;
  await writeFile(storageKey, file, contentTypes[format]);
  try {
    await save(_id, reviewed, {
      kind: "import",
      fileName: fileName.replace(/[\p{Cc}/\\]/gu, "").trim().slice(-200) || `import.${format}`,
      format,
      storageKey,
      digest: sha256(file),
    });
  } catch (error) {
    await removeFile(storageKey);
    throw error;
  }
  return String(_id);
}

/** The lines go first, so an interrupted save leaves nothing that could be confirmed. */
async function save(
  _id: Types.ObjectId,
  rows: NewRow[],
  transfer: Partial<TransferRecord>,
): Promise<void> {
  try {
    await TransferRow.insertMany(rows.map((row) => ({ ...row, transfer: _id })));
    await Transfer.create({ ...transfer, _id });
  } catch (error) {
    await TransferRow.deleteMany({ transfer: _id });
    throw error;
  }
}

/** Forgets a review that was never confirmed. */
export async function discardTransfer(id: string): Promise<void> {
  await requireAdmin();
  await connectDatabase();
  const transfer = await Transfer.findOneAndDelete({
    _id: parse(objectIdSchema, id),
    state: "review",
  }).lean();
  if (!transfer) throw refuse("conflict", "id", "This can no longer be discarded.");
  await TransferRow.deleteMany({ transfer: transfer._id });
  if (transfer.storageKey) await removeFile(transfer.storageKey);
}

// ---------------------------------------------------------------- applying

/** The owner's decision about exactly what was shown. A repeat changes nothing. */
export async function confirmTransfer(id: string, digest: string): Promise<void> {
  await requireAdmin();
  const transfer = await findTransfer(id);
  if (transfer.digest !== digest) {
    throw refuse("conflict", "id", "This is not the file that was reviewed. Reload the page.");
  }
  if (transfer.state !== "review") return;
  const counts = await countRows(transfer._id);
  if (!canConfirm({ kind: transfer.kind, state: transfer.state, counts })) {
    throw refuse("invalid", "id", "Correct the lines with problems and upload the file again.");
  }
  if (transfer.kind === "import") {
    const file = await readFile(transfer.storageKey!);
    if (!file || sha256(file) !== digest) {
      throw refuse("conflict", "id", "The reviewed file is no longer there. Upload it again.");
    }
    const planned = await TransferRow.find({ transfer: transfer._id, state: "ready" })
      .select({ reference: 1, revision: 1 })
      .lean();
    const gems = await Gem.find({ reference: { $in: planned.map((row) => row.reference) } })
      .select({ reference: 1, revision: 1 })
      .lean();
    const now = new Map(gems.map((gem) => [gem.reference, gem.revision]));
    const changed = planned.filter((row) => (now.get(row.reference) ?? 0) !== row.revision);
    if (changed.length) {
      const names = changed.slice(0, 5).map(({ reference }) => reference).join(", ");
      throw refuse(
        "conflict",
        "id",
        `Changed since this review: ${names}${changed.length > 5 ? " and others" : ""}. Upload the file again to review it afresh.`,
      );
    }
  }
  await Transfer.updateOne(
    { _id: transfer._id, state: "review" },
    { $set: { state: "applying", confirmedAt: new Date() } },
  );
}

/** Another call has already applied this line. */
class AlreadyApplied extends Error {}

/** Applies the next lines of a confirmed transfer. Call it until nothing is left. */
export async function continueTransfer(id: string): Promise<{ left: number }> {
  await requireAdmin();
  const transfer = await findTransfer(id);
  if (transfer.state === "review") {
    throw refuse("invalid", "id", "Confirm the review first.");
  }
  if (transfer.state === "done") return { left: 0 };
  const waiting = { transfer: transfer._id, state: "ready" } as const;
  const stopAt = Date.now() + BATCH_MS;
  for (const row of await TransferRow.find(waiting).sort({ line: 1 }).limit(BATCH).lean()) {
    await applyLine(row, transfer.kind === "restore" ? UNDO_REASON : null);
    if (Date.now() > stopAt) break;
  }
  const left = await TransferRow.countDocuments(waiting);
  if (!left) {
    await Transfer.updateOne(
      { _id: transfer._id, state: "applying" },
      { $set: { state: "done", finishedAt: new Date() } },
    );
  }
  return { left };
}

async function applyLine(row: TransferRowRecord, reason: string | null) {
  const { _id, gem, revision, fields, stock, action } = row;
  const waiting = { _id, state: "ready" } as const;
  try {
    await applyPlannedChange(
      { gem: gem && String(gem), revision, fields, stock, archive: action === "archive", reason },
      async (session, after, before) => {
        const undo = before && {
          fields: Object.fromEntries(
            Object.keys(fields).map((key) => [key, before[key as keyof GemRecord] ?? null]),
          ),
          stock: stock && before.stock,
        };
        const saved = await TransferRow.updateOne(
          waiting,
          {
            $set: {
              state: "applied",
              gem: after._id,
              appliedRevision: after.revision,
              undo: undo ?? null,
            },
          },
          { session },
        );
        if (!saved.matchedCount) throw new AlreadyApplied();
      },
    );
  } catch (error) {
    if (error instanceof AlreadyApplied) return;
    // Anything unexpected stops the batch. The line keeps waiting.
    if (!(error instanceof InventoryError)) throw error;
    await TransferRow.updateOne(waiting, {
      $set: {
        state: error.code === "conflict" ? "conflict" : "refused",
        problems: error.problems.map(({ message }) => message),
      },
    });
  }
}

// ---------------------------------------------------------------- undoing

/**
 * Prepares the way back, for review like an import. A stone that anyone changed
 * after the import is left alone.
 */
export async function createRestore(id: string): Promise<string> {
  await requireAdmin();
  const source = await findTransfer(id);
  if (source.kind !== "import" || source.state !== "done") {
    throw refuse("invalid", "id", "Only a finished import can be undone.");
  }
  const applied = await TransferRow.find({ transfer: source._id, state: "applied" })
    .sort({ line: 1 })
    .lean();
  if (!applied.length) throw refuse("invalid", "id", "This import changed nothing.");
  const gems = await Gem.find({ _id: { $in: applied.map(({ gem }) => gem) } }).lean();
  const earlierFiles = applied.flatMap(({ undo }) => {
    const { gallery, reportAsset, originEvidence, treatmentEvidence, classificationEvidence } =
      (undo?.fields ?? {}) as Partial<GemRecord>;
    return [
      ...(gallery ?? []),
      reportAsset,
      originEvidence?.asset,
      treatmentEvidence?.asset,
      classificationEvidence?.asset,
    ].filter((item) => item != null).map(String);
  });
  const known = await loadKnown(gems, earlierFiles, []);
  const rows = applied.map((row): NewRow => {
    const gem = known.gems.get(row.reference);
    const before = gem ? toCells(gem, known.slugs) : null;
    const plan: NewRow = {
      line: row.line,
      reference: row.reference,
      gem: row.gem,
      action: row.action === "add" ? "archive" : "edit",
      state: "ready",
      revision: gem?.revision ?? 0,
      published: gem?.publication === "published",
      fields: row.undo?.fields ?? {},
      stock: row.undo?.stock ?? null,
      changes: [],
      problems: [],
      warnings: [],
      before,
      undo: null,
      appliedRevision: null,
    };
    if (!gem || gem.revision !== row.appliedRevision) {
      const problems = ["This stone was changed after the import, so it is left as it is."];
      return { ...plan, state: "conflict", fields: {}, stock: null, problems };
    }
    if (plan.action === "archive") return plan;
    const after = { ...gem, ...plan.fields, stock: plan.stock ?? gem.stock } as GemRecord;
    const problems = plannedProblems(
      gem,
      after,
      relationsOf(after, known),
      known.range,
      UNDO_REASON,
    ).map(({ message }) => message);
    return {
      ...plan,
      state: problems.length ? "error" : "ready",
      changes: changesBetween(before, toCells(after, known.slugs)),
      problems,
    };
  });
  const _id = new mongoose.Types.ObjectId();
  await save(_id, rows, {
    kind: "restore",
    source: source._id,
    fileName: source.fileName,
    digest: sha256(JSON.stringify(rows)),
  });
  return String(_id);
}

// ---------------------------------------------------------------- reading

async function findTransfer(id: string): Promise<TransferRecord> {
  const _id = parse(objectIdSchema, id);
  await connectDatabase();
  const transfer = await Transfer.findById(_id).lean();
  if (!transfer) throw refuse("not-found", "id", "This import no longer exists.");
  return transfer;
}

async function countRows(transfer: Types.ObjectId): Promise<Record<RowState, number>> {
  const groups = await TransferRow.aggregate<{ _id: RowState; count: number }>([
    { $match: { transfer } },
    { $group: { _id: "$state", count: { $sum: 1 } } },
  ]);
  const counts = Object.fromEntries(rowStates.map((state) => [state, 0]));
  for (const { _id, count } of groups) counts[_id] = count;
  return counts as Record<RowState, number>;
}

/** One transfer with a page of its lines, those with problems first. */
export async function getTransfer(
  id: string,
  page = 1,
): Promise<{ transfer: TransferView; rows: TransferRowView[]; pages: number } | null> {
  await requireAdmin();
  if (!objectIdSchema.safeParse(id).success) return null;
  await connectDatabase();
  const record = await Transfer.findById(id).lean();
  if (!record) return null;
  const lines = await TransferRow.find({ transfer: record._id })
    .select({ fields: 0, before: 0, undo: 0 })
    .sort({ line: 1 })
    .lean();
  const waiting = lines.filter(({ state }) => state === "ready");
  const count = (list: typeof lines, test: (row: (typeof lines)[number]) => boolean) =>
    list.filter(test).length;
  const first: RowState[] = ["error", "conflict", "refused"];
  const shown = lines.filter(({ state }) => state !== "unchanged");
  const ordered = [
    ...shown.filter(({ state }) => first.includes(state)),
    ...shown.filter(({ state }) => !first.includes(state)),
  ];
  return {
    transfer: {
      id: String(record._id),
      kind: record.kind,
      state: record.state,
      source: record.source && String(record.source),
      fileName: record.fileName,
      digest: record.digest,
      createdAt: record.createdAt.toISOString(),
      finishedAt: record.finishedAt?.toISOString() ?? null,
      counts: Object.fromEntries(
        rowStates.map((state) => [state, count(lines, (row) => row.state === state)]),
      ) as Record<RowState, number>,
      adds: count(waiting, ({ action }) => action === "add"),
      edits: count(waiting, ({ action }) => action === "edit"),
      archives: count(waiting, ({ action }) => action === "archive"),
      live: count(waiting, ({ published }) => published),
    },
    rows: ordered.slice((page - 1) * ROWS_PER_PAGE, page * ROWS_PER_PAGE).map((row) => ({
      id: String(row._id),
      line: row.line,
      reference: row.reference,
      gem: row.gem && String(row.gem),
      action: row.action,
      state: row.state,
      published: row.published,
      changes: row.changes,
      problems: row.problems,
      warnings: row.warnings,
    })),
    pages: Math.max(1, Math.ceil(ordered.length / ROWS_PER_PAGE)),
  };
}

export type TransferSummary = Pick<
  TransferView,
  "id" | "kind" | "state" | "fileName" | "createdAt"
> & { applied: number };

/** The latest imports and undone imports. */
export async function listTransfers(): Promise<TransferSummary[]> {
  await requireAdmin();
  await connectDatabase();
  const transfers = await Transfer.find().sort({ createdAt: -1, _id: -1 }).limit(20).lean();
  const applied = await TransferRow.aggregate<{ _id: unknown; count: number }>([
    { $match: { transfer: { $in: transfers.map(({ _id }) => _id) }, state: "applied" } },
    { $group: { _id: "$transfer", count: { $sum: 1 } } },
  ]);
  const counts = new Map(applied.map(({ _id, count }) => [String(_id), count]));
  return transfers.map(({ _id, kind, state, fileName, createdAt }) => ({
    id: String(_id),
    kind,
    state,
    fileName,
    createdAt: createdAt.toISOString(),
    applied: counts.get(String(_id)) ?? 0,
  }));
}

/**
 * The uploaded file as it came, or a snapshot: the stones it changes, with all
 * their values from before.
 */
export async function readTransfer(
  id: string,
  content: "original" | "snapshot",
  format: TransferFormat,
): Promise<TransferFile | null> {
  await requireAdmin();
  if (!objectIdSchema.safeParse(id).success) return null;
  await connectDatabase();
  const transfer = await Transfer.findById(id).lean();
  if (!transfer) return null;
  if (content === "original") {
    const body = transfer.storageKey && (await readFile(transfer.storageKey));
    if (!body || !transfer.format) return null;
    return {
      body,
      contentType: contentTypes[transfer.format],
      name: `import-${id}.${transfer.format}`,
    };
  }
  const rows = await TransferRow.find({
    transfer: transfer._id,
    before: { $ne: null },
    state: { $nin: ["unchanged", "error"] },
  })
    .sort({ line: 1 })
    .lean();
  return {
    body: await writeTransferFile(
      rows.map(({ before }) => before!),
      format,
    ),
    contentType: contentTypes[format],
    name: `before-${transfer.kind}-${id}.${format}`,
  };
}
