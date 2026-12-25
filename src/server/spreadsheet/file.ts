import "server-only";
import {
  columnByKey,
  columns,
  MAX_TRANSFER_BYTES,
  MAX_TRANSFER_ROWS,
  type Cells,
  type ColumnKey,
  type TransferFormat,
} from "@/lib/transfer";
import { refuse } from "../operations";
import { parseCsv, writeCsv, type SheetRow } from "./csv";
import { readWorkbook, writeWorkbook } from "./workbook";

// Text that a spreadsheet could take for a formula gets an apostrophe in front
// on the way out, and loses one on the way in, so nothing changes in between.
const FORMULA = /^'*\s*[=+\-@＝＋－＠]/;
export const protect = (text: string) => (FORMULA.test(text) ? `'${text}` : text);
export const unprotect = (text: string) =>
  text.startsWith("'") && FORMULA.test(text) ? text.slice(1) : text;

const unfit = (message: string) => refuse("invalid", "file", message);

export type FileRow = { line: number; cells: Cells };

/** Reads an uploaded file, whatever its name says, into named cells. */
export async function readTransferFile(
  file: Buffer,
): Promise<{ format: TransferFormat; rows: FileRow[] }> {
  if (!file.length) throw unfit("This file is empty.");
  if (file.length > MAX_TRANSFER_BYTES) {
    throw unfit(`The file is larger than ${MAX_TRANSFER_BYTES / 1024 / 1024} MB. Split it.`);
  }
  const start = file.toString("latin1", 0, 4);
  if (start === "\xd0\xcf\x11\xe0") {
    throw unfit("This is an old .xls file or is protected by a password. Save it as .xlsx without a password.");
  }
  if (start.startsWith("PK")) return { format: "xlsx", rows: name(await readWorkbook(file), false) };
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(file);
  } catch {
    text = "\0";
  }
  if (text.includes("\0")) {
    throw unfit("This is not an .xlsx or UTF-8 text file. In Excel, choose “CSV UTF-8” when saving.");
  }
  // Excel separates with semicolons where the comma is the decimal sign.
  const delimiter = /^[^\n]*;/.test(text) && !/^[^\n]*,/.test(text) ? ";" : ",";
  return { format: "csv", rows: name(parseCsv(text, delimiter), true) };
}

/** Matches cells with the names in the first row and drops empty rows. */
function name(rows: SheetRow[], plainText: boolean): FileRow[] {
  const [header, ...lines] = rows.filter(({ cells }) => cells.some((cell) => cell.trim()));
  if (!header) throw unfit("This file is empty.");
  const keys = header.cells.map((cell) => cell.trim().toLowerCase());
  while (keys.at(-1) === "") keys.pop();
  if (!keys.includes("gem_id")) {
    throw unfit("The first row must hold the column names, with gem_id among them. Start from a template.");
  }
  const unknown = keys.filter((key) => !columnByKey.has(key));
  if (unknown.length) {
    const list = unknown.map((key) => (key ? `“${key.slice(0, 40)}”` : "one without a name"));
    throw unfit(`These columns are not known: ${list.slice(0, 5).join(", ")}. Remove or rename them.`);
  }
  const twice = keys.find((key, index) => keys.indexOf(key) !== index);
  if (twice) throw unfit(`The column ${twice} is there twice.`);
  if (!lines.length) throw unfit("There are no stones below the column names.");
  if (lines.length > MAX_TRANSFER_ROWS) {
    throw unfit(`The file has ${lines.length} stones. Split it into files of ${MAX_TRANSFER_ROWS} at most.`);
  }
  return lines.map(({ line, cells }) => {
    if (cells.slice(keys.length).some((cell) => cell.trim())) {
      throw unfit(`Line ${line} has more cells than there are columns.`);
    }
    const named: Cells = {};
    for (const [index, key] of keys.entries()) {
      const text = (cells[index] ?? "").trim();
      // A workbook marks its formulas. In plain text only the sign tells.
      if (plainText && text.startsWith("=")) {
        throw unfit(
          `Line ${line}, ${key}: this looks like a formula. Paste the value, or put an apostrophe in front to keep it as text.`,
        );
      }
      named[key as ColumnKey] = unprotect(text);
    }
    return { line, cells: named };
  });
}

/** The same columns in the same order in both formats. */
export async function writeTransferFile(
  rows: Cells[],
  format: TransferFormat,
  guide: string[][] | null = null,
): Promise<Buffer> {
  const table = [
    columns.map(({ key }) => key as string),
    ...rows.map((cells) => columns.map(({ key }) => protect(cells[key] ?? ""))),
  ];
  return format === "csv" ? writeCsv(table) : writeWorkbook(table, guide);
}

/** A file for the administrator to download. */
export type TransferFile = { body: Buffer; contentType: string; name: string };

export const contentTypes: Record<TransferFormat, string> = {
  csv: "text/csv; charset=utf-8",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};
