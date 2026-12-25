import {
  classifications,
  stockStates,
  transparencies,
  treatments,
} from "./gem";

// The spreadsheet format for stones. The names in the first row are fixed, so
// a file made today still works after the site changes. The owner's guide is
// docs/vithana/SPREADSHEETS.md.

export const transferFormats = ["xlsx", "csv"] as const;
export type TransferFormat = (typeof transferFormats)[number];
export const formatLabels: Record<TransferFormat, string> = {
  xlsx: "Excel (.xlsx)",
  csv: "CSV (UTF-8)",
};

/** Small enough to reach any host in one request. */
export const MAX_TRANSFER_BYTES = 3 * 1024 * 1024;
export const MAX_TRANSFER_ROWS = 1000;
/** The sheet that holds the stones in a workbook with several. */
export const SHEET_NAME = "Stones";
/** Empties a value. A blank cell leaves it as it is. */
export const CLEAR = "[clear]";

type Column = {
  key: string;
  label: string;
  hint: string;
  /** Written as a real number in Excel. Everything else is text. */
  number?: true;
  /** An identifier. Excel must not have turned it into a number. */
  identifier?: true;
  /** May be emptied with [clear]. */
  clearable?: true;
};

const oneOf = (values: readonly string[]) => `One of: ${values.join(", ")}`;

export const columns = [
  {
    key: "gem_id",
    label: "Gem ID",
    hint: "Required. The permanent ID, for example VG-001. It decides which stone a line is about.",
    identifier: true,
  },
  {
    key: "category",
    label: "Category",
    hint: "The web address of a category, as listed below.",
    clearable: true,
  },
  { key: "name", label: "Name", hint: "Required for a new stone. Up to 120 characters." },
  { key: "gem_type", label: "Gem type", hint: "For example Sapphire.", clearable: true },
  {
    key: "weight_ct",
    label: "Weight (ct)",
    hint: "Carats, up to 3 decimal places.",
    number: true,
    clearable: true,
  },
  {
    key: "length_mm",
    label: "Length (mm)",
    hint: "Millimetres, up to 3 decimal places.",
    number: true,
    clearable: true,
  },
  {
    key: "width_mm",
    label: "Width (mm)",
    hint: "Millimetres, up to 3 decimal places.",
    number: true,
    clearable: true,
  },
  {
    key: "depth_mm",
    label: "Depth (mm)",
    hint: "Millimetres, up to 3 decimal places.",
    number: true,
    clearable: true,
  },
  { key: "colour", label: "Colour", hint: "For example Blue.", clearable: true },
  { key: "shape", label: "Shape", hint: "For example Oval.", clearable: true },
  { key: "cut", label: "Cut", hint: "For example Mixed.", clearable: true },
  { key: "clarity", label: "Clarity", hint: "For example Eye clean.", clearable: true },
  {
    key: "transparency",
    label: "Transparency",
    hint: oneOf(transparencies),
    clearable: true,
  },
  {
    key: "origin",
    label: "Origin",
    hint: "Visitors see it only after its evidence is added in the editor.",
    clearable: true,
  },
  { key: "treatment", label: "Treatment", hint: oneOf(treatments), clearable: true },
  {
    key: "treatment_details",
    label: "Treatment details",
    hint: "Up to 500 characters.",
    clearable: true,
  },
  {
    key: "natural_or_synthetic",
    label: "Natural or synthetic",
    hint: oneOf(classifications),
    clearable: true,
  },
  { key: "laboratory", label: "Laboratory", hint: "Who issued the report.", clearable: true },
  {
    key: "report_number",
    label: "Report number",
    hint: "Exactly as printed on the report.",
    identifier: true,
    clearable: true,
  },
  {
    key: "price_usd",
    label: "Price in USD",
    hint: "For example 850.00. No commas or currency sign.",
    number: true,
    clearable: true,
  },
  {
    key: "price_lkr",
    label: "Price in LKR",
    hint: "For example 265000.00. Never calculated from the USD price.",
    number: true,
    clearable: true,
  },
  {
    key: "stock",
    label: "Availability",
    hint: `${oneOf(stockStates)}. A sold stone can only be changed back in the editor.`,
  },
  {
    key: "description",
    label: "Description",
    hint: "Up to 5,000 characters.",
    clearable: true,
  },
  { key: "featured", label: "Featured", hint: "yes or no" },
  {
    key: "photo_ids",
    label: "Photographs",
    hint: "IDs of approved photographs in display order, with spaces between them. They replace the whole gallery.",
    identifier: true,
    clearable: true,
  },
  {
    key: "cover_photo_id",
    label: "Cover photograph",
    hint: "One of the photographs. A new stone uses its first photograph if this is blank.",
    identifier: true,
    clearable: true,
  },
  {
    key: "report_id",
    label: "Report for visitors",
    hint: "ID of an approved report.",
    identifier: true,
    clearable: true,
  },
  {
    key: "listing",
    label: "Listing",
    hint: "For information only: draft, published or archived. Change it in the editor.",
  },
  {
    key: "revision",
    label: "Revision",
    hint: "Written by the export. It stops an old file from undoing newer changes. Leave it as it is, and blank for a new stone.",
  },
] as const satisfies readonly Column[];

export type ColumnKey = (typeof columns)[number]["key"];
/** One line as text. A column that is not in the file is missing here. */
export type Cells = Partial<Record<ColumnKey, string>>;
export const columnByKey = new Map<string, Column>(columns.map((column) => [column.key, column]));

export const transferKinds = ["import", "restore"] as const;
export type TransferKind = (typeof transferKinds)[number];

export const transferStates = [
  /** Checked and shown. No stone has been changed. */
  "review",
  /** Confirmed. Lines are being applied, or wait to be continued. */
  "applying",
  "done",
] as const;
export type TransferState = (typeof transferStates)[number];

export const rowStates = [
  /** Cannot be applied as it is. */
  "error",
  /** The stone changed after the file was exported, or after the import. */
  "conflict",
  /** Waits for confirmation, or for its turn. */
  "ready",
  "unchanged",
  "applied",
  /** Something changed between the review and its turn. Nothing was saved. */
  "refused",
] as const;
export type RowState = (typeof rowStates)[number];
export type RowAction = "add" | "edit" | "archive";
export type CellChange = { label: string; from: string; to: string };

export type TransferRowView = {
  id: string;
  line: number;
  reference: string;
  /** The stone, once it exists. */
  gem: string | null;
  action: RowAction;
  state: RowState;
  /** Visitors can see this stone now. */
  published: boolean;
  changes: CellChange[];
  /** Why it cannot be applied. */
  problems: string[];
  /** What else happens when it is applied. */
  warnings: string[];
};

export type TransferView = {
  id: string;
  kind: TransferKind;
  state: TransferState;
  /** The import that a restore undoes. */
  source: string | null;
  fileName: string;
  /** Identifies exactly what was reviewed. */
  digest: string;
  createdAt: string;
  finishedAt: string | null;
  counts: Record<RowState, number>;
  /** Lines to apply, by what they do. */
  adds: number;
  edits: number;
  archives: number;
  /** Lines to apply that change a stone visitors can see. */
  live: number;
};

/** "3 stones", "1 stone". */
export const stones = (count: number) => `${count} ${count === 1 ? "stone" : "stones"}`;

/** Whether the owner may confirm it. An import must be free of problems. */
export const canConfirm = ({ kind, state, counts }: Pick<TransferView, "kind" | "state" | "counts">) =>
  state === "review" &&
  counts.ready > 0 &&
  (kind === "restore" || counts.error + counts.conflict === 0);
