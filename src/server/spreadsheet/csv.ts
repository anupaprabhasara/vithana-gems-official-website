import "server-only";
import { refuse } from "../operations";

export type SheetRow = { line: number; cells: string[] };

const broken = (line: number, message: string) =>
  refuse("invalid", "file", `Line ${line}: ${message}`);

/** Reads RFC 4180 text. Each row carries the line on which it starts. */
export function parseCsv(text: string, delimiter: string): SheetRow[] {
  const rows: SheetRow[] = [];
  let line = 1;
  let row: SheetRow = { line, cells: [] };
  let at = 0;
  for (;;) {
    let cell = "";
    if (text[at] === '"') {
      const opened = line;
      for (at += 1; ; at += 1) {
        if (at >= text.length) throw broken(opened, "a quotation mark is never closed.");
        if (text[at] === '"') {
          if (text[at + 1] !== '"') break;
          at += 1;
        }
        if (text[at] === "\n") line += 1;
        cell += text[at];
      }
      at += 1;
    } else {
      const start = at;
      while (at < text.length && !`${delimiter}\r\n`.includes(text[at])) at += 1;
      cell = text.slice(start, at);
      if (cell.includes('"')) {
        throw broken(line, "a quotation mark stands inside a value that is not in quotation marks.");
      }
    }
    row.cells.push(cell);
    if (text[at] === delimiter) {
      at += 1;
      continue;
    }
    if (at < text.length && text[at] !== "\r" && text[at] !== "\n") {
      throw broken(line, "there is text after a closing quotation mark.");
    }
    rows.push(row);
    if (text[at] === "\r" && text[at + 1] === "\n") at += 1;
    at += 1;
    if (at >= text.length) return rows;
    line += 1;
    row = { line, cells: [] };
  }
}

const quoted = (cell: string) =>
  /[",;\r\n]|^\s|\s$/.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell;

/** The mark at the start tells Excel that the text is UTF-8. */
export const writeCsv = (rows: string[][]) =>
  Buffer.from(`\ufeff${rows.map((row) => `${row.map(quoted).join(",")}\r\n`).join("")}`);
