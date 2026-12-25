import "server-only";
import { inflateRawSync } from "node:zlib";
import { readXlsx, writeXlsx, type Workbook } from "hucre/xlsx";
import { columns, columnByKey, SHEET_NAME } from "@/lib/transfer";
import { refuse } from "../operations";
import type { SheetRow } from "./csv";

/** Everything inside a workbook together, once unpacked. */
const MAX_UNPACKED = 40 * 1024 * 1024;
const MAX_PARTS = 200;

const unfit = (message: string) => refuse("invalid", "file", message);
const damaged = () => unfit("The workbook is damaged. Open it in Excel and save it again as .xlsx.");

/**
 * An .xlsx file is a ZIP archive. This unpacks every part under one limit
 * before the parser sees the file, whatever sizes the archive claims.
 */
export function checkWorkbook(file: Buffer): void {
  try {
    const end = file.lastIndexOf("PK\x05\x06", file.length, "latin1");
    if (end < 0) throw damaged();
    const parts = file.readUInt16LE(end + 10);
    if (parts > MAX_PARTS) throw unfit("The workbook has too many parts. Copy the stones into a new one.");
    let left = MAX_UNPACKED;
    let at = file.readUInt32LE(end + 16);
    for (let part = 0; part < parts; part++) {
      if (file.readUInt32LE(at) !== 0x02014b50) throw damaged();
      const nameLength = file.readUInt16LE(at + 28);
      const name = file.toString("utf8", at + 46, at + 46 + nameLength);
      if (file.readUInt16LE(at + 8) & 1) throw unfit("The workbook is protected by a password.");
      if (/vbaProject|macrosheets|activeX|embeddings|externalLinks/i.test(name)) {
        throw unfit(
          "The workbook holds macros, embedded files or links to other workbooks. Copy the values into a new workbook.",
        );
      }
      const method = file.readUInt16LE(at + 10);
      const local = file.readUInt32LE(at + 42);
      if (file.readUInt32LE(local) !== 0x04034b50) throw damaged();
      const start = local + 30 + file.readUInt16LE(local + 26) + file.readUInt16LE(local + 28);
      const packed = file.subarray(start, start + file.readUInt32LE(at + 20));
      if (method !== 0 && method !== 8) throw damaged();
      const body =
        method === 0 ? packed : inflateRawSync(packed, { maxOutputLength: Math.max(left, 1) });
      left -= body.length;
      if (left < 0) throw tooLarge();
      // Office never writes these. They are how XML files attack their readers.
      if (/\.(xml|rels|vml)$/i.test(name) && /<!(DOCTYPE|ENTITY)/i.test(body.toString("latin1"))) {
        throw unfit("The workbook holds a structure that is not accepted.");
      }
      at += 46 + nameLength + file.readUInt16LE(at + 30) + file.readUInt16LE(at + 32);
    }
  } catch (error) {
    const { code } = error as { code?: string };
    if (code === "ERR_BUFFER_TOO_LARGE") throw tooLarge();
    // Reading beyond the end, or data that cannot be unpacked.
    if (code === "ERR_OUT_OF_RANGE" || code?.startsWith("Z_")) throw damaged();
    throw error;
  }
}

const tooLarge = () =>
  unfit("The workbook is too large once unpacked. Split it, or copy the stones into a new one.");

/** The rows that hold something, as text. Nothing in the file is calculated or opened. */
export async function readWorkbook(file: Buffer): Promise<SheetRow[]> {
  checkWorkbook(file);
  let workbook: Workbook;
  try {
    // `sparse` keeps memory in line with what is there, not with its corners.
    workbook = await readXlsx(file, { sparse: true, maxDecompressedBytes: MAX_UNPACKED });
  } catch {
    throw damaged();
  }
  const { sheets } = workbook;
  const sheet =
    sheets.find(({ name }) => name.trim().toLowerCase() === SHEET_NAME.toLowerCase()) ??
    (sheets.length === 1 ? sheets[0] : undefined);
  if (!sheet) throw unfit(`Name the sheet with the stones “${SHEET_NAME}”.`);

  const rows = new Map<number, string[]>();
  const found = [...(sheet.cells ?? [])]
    .map(([place, cell]) => ({ place: place.split(",").map(Number), cell }))
    .sort((one, other) => one.place[0] - other.place[0] || one.place[1] - other.place[1]);
  // The names in the first row that holds anything.
  const header = found[0]?.place[0];
  const names = new Map<number, string>();
  for (const { place, cell } of found) {
    const [row, column] = place;
    const where = `Line ${row + 1}, column ${letters(column)}`;
    if (cell.type === "formula" || cell.formula !== undefined) {
      throw unfit(`${where}: formulas are not accepted. Paste the value instead.`);
    }
    const { value } = cell;
    if (value === null || value === "") continue;
    if (value instanceof Date || typeof value === "boolean" || cell.type === "error") {
      throw unfit(`${where}: Excel stored a date, TRUE or FALSE, or an error here. Format the cell as Text and type the value again.`);
    }
    if (row === header) names.set(column, String(value).trim().toLowerCase());
    if (typeof value === "number" && columnByKey.get(names.get(column) ?? "")?.identifier) {
      throw unfit(`${where}: Excel stored this ID as a number and may have dropped zeros. Format the cell as Text and type it again.`);
    }
    // Columns this far to the right are refused as unknown, so none is lost.
    if (column >= 200) throw unfit(`${where}: there is no such column.`);
    const cells = rows.get(row) ?? [];
    while (cells.length < column) cells.push("");
    cells[column] = String(value);
    rows.set(row, cells);
  }
  return [...rows].map(([row, cells]) => ({ line: row + 1, cells }));
}

function letters(column: number): string {
  const rest = Math.floor(column / 26);
  return (rest ? letters(rest - 1) : "") + String.fromCharCode(65 + (column % 26));
}

/** A real number where that keeps the value exactly, so that Excel can add it up. */
function typed(text: string): string | number {
  const number = Number(text);
  return text && String(number) === text.replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "")
    ? number
    : text;
}

/** `guide` becomes a second sheet with an explanation of each column. */
export async function writeWorkbook(rows: string[][], guide: string[][] | null): Promise<Buffer> {
  const [header, ...lines] = rows;
  const numbers = header.map((key) => Boolean(columnByKey.get(key)?.number));
  const file = await writeXlsx({
    sheets: [
      {
        name: SHEET_NAME,
        // Text format keeps zeros and stops Excel from inventing dates.
        columns: columns.map(({ key }) => ({
          width: key === "description" ? 50 : 20,
          numFmt: columnByKey.get(key)?.number
            ? key.startsWith("price")
              ? "0.00"
              : "0.00#"
            : "@",
        })),
        rows: [
          header,
          ...lines.map((cells) =>
            cells.map((cell, index) => (cell === "" ? null : numbers[index] ? typed(cell) : cell)),
          ),
        ],
      },
      ...(guide ? [{ name: "Guide", columns: [{ width: 24 }, { width: 100 }], rows: guide }] : []),
    ],
  });
  return Buffer.from(file);
}
