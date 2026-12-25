import { readFileSync } from "node:fs";
import { deflateRawSync } from "node:zlib";
import { writeXlsx, type CellValue, type WriteOptions } from "hucre/xlsx";
import { expect, test } from "vitest";
import { columns, type Cells } from "@/lib/transfer";
import { InventoryError } from "@/server/operations";
import { parseCsv } from "@/server/spreadsheet/csv";
import { protect, readTransferFile, unprotect, writeTransferFile } from "@/server/spreadsheet/file";
import { checkWorkbook, readWorkbook } from "@/server/spreadsheet/workbook";

const read = (text: string) => readTransferFile(Buffer.from(text));
const refusal = async (work: Promise<unknown>) => {
  const error = await work.then(
    () => null,
    (reason: unknown) => reason,
  );
  if (!(error instanceof InventoryError)) throw error ?? new Error("Not refused");
  return error.message;
};
const book = async (
  rows: (CellValue | { formula: string })[][],
  more: Partial<WriteOptions> = {},
  name = "Stones",
) => Buffer.from(await writeXlsx({ sheets: [{ name, rows }], ...more }));

/** A ZIP archive with these parts, as small as the format allows. */
function zip(parts: Record<string, Buffer>, flags = 0): Buffer {
  const files: Buffer[] = [];
  const list: Buffer[] = [];
  let offset = 0;
  for (const [name, body] of Object.entries(parts)) {
    const packed = deflateRawSync(body);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt16LE(name.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(flags, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(packed.length, 20);
    // The claimed size stays 0, as an attacker would have it.
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);
    files.push(local, Buffer.from(name), packed);
    list.push(central, Buffer.from(name));
    offset += 30 + name.length + packed.length;
  }
  const directory = Buffer.concat(list);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(parts).length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...files, directory, end]);
}

test("CSV rows keep their line numbers, quotes and line breaks", () => {
  expect(parseCsv('a,"b ""x"", y"\r\n\n"one\ntwo",3\n4,', ",")).toEqual([
    { line: 1, cells: ["a", 'b "x", y'] },
    { line: 2, cells: [""] },
    { line: 3, cells: ["one\ntwo", "3"] },
    { line: 5, cells: ["4", ""] },
  ]);
  expect(() => parseCsv('a\n"open', ",")).toThrow("Line 2: a quotation mark is never closed.");
  expect(() => parseCsv('"a"b', ",")).toThrow("after a closing quotation mark");
  expect(() => parseCsv('a"b', ",")).toThrow("inside a value");
});

test("text that looks like a formula is disarmed and comes back unchanged", () => {
  for (const text of ["=1+1", "+94 77", "-2", "@x", "'=x", "''+x", " =x", "＝1"]) {
    expect(protect(text)).toBe(`'${text}`);
    expect(unprotect(protect(text))).toBe(text);
  }
  for (const text of ["Blue", "'quoted'", "1-2", ""]) {
    expect(protect(text)).toBe(text);
    expect(unprotect(text)).toBe(text);
  }
});

test("both formats return exactly what was written", async () => {
  const rows: Cells[] = [
    {
      gem_id: "0012",
      name: "=HYPERLINK(\"http://example.com\")",
      weight_ct: "1.525",
      price_usd: "850.00",
      price_lkr: "265000.50",
      report_number: "00000000001234567890123",
      description: 'Two lines,\n"quoted"; නිල් මැණික්',
      revision: "3",
    },
    { gem_id: "A".repeat(40), price_usd: "90071992547409.91" },
  ];
  for (const format of ["csv", "xlsx"] as const) {
    const file = await writeTransferFile(rows, format, [["Column", "What to enter"]]);
    const result = await readTransferFile(file);
    expect(result.format).toBe(format);
    expect(result.rows).toHaveLength(2);
    for (const [index, { cells }] of result.rows.entries()) {
      const filled = Object.fromEntries(Object.entries(cells).filter(([, text]) => text));
      // Excel holds real numbers there, so trailing zeros go.
      const wanted: Cells = { ...rows[index] };
      if (format === "xlsx" && index === 0) {
        Object.assign(wanted, { price_usd: "850", price_lkr: "265000.5" });
      }
      expect(filled).toEqual(wanted);
    }
  }
  const text = (await writeTransferFile(rows, "csv")).toString();
  expect(text.startsWith("\ufeffgem_id,category,name,")).toBe(true);
  expect(text).not.toMatch(/(^|,|")=/m);
});

test("the column names are fixed and files are matched by them", async () => {
  expect(columns.map(({ key }) => key)).toMatchSnapshot();
  const { rows } = await read("Name , GEM_ID\r\nBlue,001\r\n,\r\n");
  expect(rows).toEqual([{ line: 2, cells: { name: "Blue", gem_id: "001" } }]);
  // Excel in some countries.
  expect((await read("gem_id;name\n1;Blue, dark")).rows[0].cells.name).toBe("Blue, dark");
  expect(await refusal(read("name\nx"))).toContain("gem_id among them");
  expect(await refusal(read("gem_id,email\nx,y"))).toContain("“email”");
  expect(await refusal(read("gem_id,name,name\nx,y,z"))).toContain("name is there twice");
  expect(await refusal(read("gem_id,name\nx,y,z"))).toContain("Line 2 has more cells");
  expect(await refusal(read("gem_id,name"))).toContain("no stones");
  expect(await refusal(read(""))).toContain("empty");
  expect(await refusal(read(`gem_id\n${"x\n".repeat(1001)}`))).toContain("1001 stones");
  expect(await refusal(read("gem_id,name\nx,=1+1"))).toContain("Line 2, name");
});

test("files of another kind are refused", async () => {
  const old = Buffer.concat([Buffer.from("d0cf11e0a1b11ae1", "hex"), Buffer.alloc(600)]);
  expect(await refusal(readTransferFile(old))).toContain("old .xls");
  const utf16 = Buffer.from("\ufeffgem_id\nx", "utf16le");
  expect(await refusal(readTransferFile(utf16))).toContain("CSV UTF-8");
  expect(await refusal(readTransferFile(Buffer.from("gem_id\nCaf\xe9", "latin1")))).toContain(
    "CSV UTF-8",
  );
  expect(await refusal(readTransferFile(Buffer.alloc(3 * 1024 * 1024 + 1, 97)))).toContain("3 MB");
  expect(await refusal(readTransferFile(Buffer.from("PK\x03\x04 nothing")))).toContain("damaged");
  const good = await book([["gem_id"], ["001"]]);
  expect(await refusal(readTransferFile(good.subarray(0, good.length - 40)))).toContain("damaged");
});

test("workbooks are read as plain values only", async () => {
  const good = await book([[], ["gem_id", "weight_ct"], ["001", 1.1], [], ["=x", 2]]);
  expect((await readTransferFile(good)).rows).toEqual([
    { line: 3, cells: { gem_id: "001", weight_ct: "1.1" } },
    { line: 5, cells: { gem_id: "=x", weight_ct: "2" } },
  ]);
  const refused = async (cell: CellValue | { formula: string }, header = "name") =>
    refusal(readTransferFile(await book([["gem_id", header], ["001", cell]])));
  expect(await refused({ formula: "1+1" })).toBe(
    "Line 2, column B: formulas are not accepted. Paste the value instead.",
  );
  expect(await refused(new Date())).toContain("Line 2, column B: Excel stored a date");
  expect(await refused(true)).toContain("TRUE or FALSE");
  expect(await refused(12345, "report_number")).toContain("may have dropped zeros");
  expect(await refusal(readTransferFile(await book([["gem_id"], [1]])))).toContain("column A");

  const two = Buffer.from(
    await writeXlsx({ sheets: ["A", "B"].map((name) => ({ name, rows: [["gem_id"], ["x"]] })) }),
  );
  expect(await refusal(readTransferFile(two))).toContain("“Stones”");
});

test("unsafe workbooks are refused before they are read", async () => {
  const macros = await book([["gem_id"], ["001"]], { vbaProject: new Uint8Array([1, 2, 3]) } as never);
  expect(await refusal(readTransferFile(macros))).toContain("macros");

  const part = (name: string, body: string | Buffer, flags = 0) => () =>
    checkWorkbook(zip({ [name]: Buffer.from(body as string) }, flags));
  expect(part("xl/workbook.xml", "<workbook/>")).not.toThrow();
  expect(part("xl/workbook.xml", '<!DOCTYPE x [<!ENTITY a "b">]>')).toThrow("not accepted");
  expect(part("xl/externalLinks/externalLink1.xml", "<x/>")).toThrow("links to other workbooks");
  expect(part("xl/workbook.xml", "<x/>", 1)).toThrow("password");
  // About 60 KB that unpack to 60 MB, in one part and spread over several.
  expect(part("xl/sheet.xml", Buffer.alloc(60 * 1024 * 1024))).toThrow("too large once unpacked");
  const many = Array.from({ length: 6 }, (_, n) => [`xl/${n}.xml`, Buffer.alloc(10 * 1024 * 1024)]);
  expect(() => checkWorkbook(zip(Object.fromEntries(many)))).toThrow("too large once unpacked");
  const parts = Array.from({ length: 201 }, (_, n) => [`xl/${n}.xml`, Buffer.from("x")]);
  expect(() => checkWorkbook(zip(Object.fromEntries(parts)))).toThrow("too many parts");
});

test("the empty template for the owner has every column and no stone", async () => {
  const template = (format: string) =>
    readFileSync(new URL(`../../docs/vithana/templates/stones-template.${format}`, import.meta.url));
  // After a change of columns: download the template again at /admin/imports.
  expect(template("csv")).toEqual(await writeTransferFile([], "csv"));
  const rows = await readWorkbook(template("xlsx"));
  expect(rows.map(({ cells }) => cells)).toEqual([columns.map(({ key }) => key)]);
});
