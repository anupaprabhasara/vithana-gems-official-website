import { readFileSync } from "node:fs";
import { beforeEach, expect, test, vi } from "vitest";
import { canConfirm, type Cells, type TransferFormat } from "@/lib/transfer";
import * as gems from "@/server/admin/gems";
import { withdrawAsset } from "@/server/admin/media";
import * as transfers from "@/server/admin/transfers";
import { readFile, writeFile } from "@/server/media/storage";
import { Asset } from "@/server/models/asset";
import { Gem } from "@/server/models/gem";
import { InventoryEvent } from "@/server/models/inventory-event";
import { Transfer, TransferRow } from "@/server/models/transfer";
import { InventoryError } from "@/server/operations";
import { readTransferFile, writeTransferFile } from "@/server/spreadsheet/file";
import { resetDatabase, seedDemoData } from "../../scripts/fixtures";
import { setUpTestDatabase } from "../setup/database";

const access = vi.hoisted(() => ({ allowed: true }));
vi.mock("@/server/admin/access", () => ({
  requireAdmin: async () => {
    if (!access.allowed) throw new Error("refused");
  },
}));

setUpTestDatabase();
beforeEach(async () => {
  access.allowed = true;
  await resetDatabase();
  await seedDemoData();
});

const load = async (reference: string) => (await Gem.findOne({ reference }).lean())!;
const everything = () => Gem.find().sort({ _id: 1 }).lean();
const all = {
  search: "",
  publication: "current",
  stock: "any",
  category: null,
  page: 1,
} as const;
const edit = async (reference: string, input: unknown) => {
  const { _id, revision } = await load(reference);
  return gems.updateGem(String(_id), revision, input);
};
const refusal = async (work: Promise<unknown>) => {
  const error = await work.then(
    () => null,
    (reason: unknown) => reason,
  );
  if (!(error instanceof InventoryError)) throw error ?? new Error("Not refused");
  return error.message;
};
const upload = async (rows: Cells[], format: TransferFormat = "csv") =>
  transfers.createImport(await writeTransferFile(rows, format), `stones.${format}`);
const view = async (id: string) => (await transfers.getTransfer(id))!;
const finish = async (id: string) => {
  while ((await transfers.continueTransfer(id)).left);
};
const apply = async (id: string) => {
  await transfers.confirmTransfer(id, (await view(id)).transfer.digest);
  await finish(id);
  return view(id);
};
/** The one line of a file with one line. */
const review = async (cells: Cells) => (await view(await upload([cells]))).rows[0];

test("every operation refuses an unauthorised caller and touches nothing", async () => {
  access.allowed = false;
  for (const [name, operation] of Object.entries(transfers)) {
    await expect((operation as (id: unknown) => Promise<unknown>)("x"), name).rejects.toThrow(
      "refused",
    );
  }
  expect(await Transfer.countDocuments()).toBe(0);
});

test.each(["csv", "xlsx"] as const)("an untouched %s export changes nothing", async (format) => {
  await edit("VG-002", { description: "=1+1", colour: "-", reportNumber: "000123" });
  const before = await everything();
  const { body, name } = await transfers.exportGems({ ...all, publication: "current" }, format);
  expect(name).toMatch(new RegExp(`\\.${format}$`));
  const { rows } = await readTransferFile(body);
  expect(rows.map(({ cells }) => cells.gem_id)).toEqual([
    "VG-001",
    "VG-002",
    "VG-003",
    "VG-004",
    "VG-005",
    "VG-006",
  ]);
  const { transfer } = await view(await transfers.createImport(body, name));
  expect(transfer.counts).toMatchObject({ unchanged: 6, ready: 0, error: 0, conflict: 0 });
  expect(canConfirm(transfer)).toBe(false);
  expect(await everything()).toEqual(before);
});

test("an export follows the filters and holds nothing private", async () => {
  const { body } = await transfers.exportGems({ ...all, stock: "sold" }, "csv");
  expect((await readTransferFile(body)).rows.map(({ cells }) => cells.gem_id)).toEqual(["VG-005"]);
  const text = (await transfers.exportGems(all, "csv")).body.toString();
  expect(text).not.toMatch(/Demo evidence|originals\/|clean\/|quotationCount/);
});

test.each(["csv", "xlsx"] as const)("the %s sample becomes drafts, once", async (format) => {
  const file = readFileSync(`docs/vithana/samples/sample-stones.${format}`);
  const before = await everything();
  const id = await transfers.createImport(file, `sample-stones.${format}`);
  const { transfer } = await view(id);
  expect(transfer).toMatchObject({ state: "review", adds: 3, edits: 0, live: 0 });
  // The review itself changes no stone and applies nothing.
  expect(await everything()).toEqual(before);
  expect(await refusal(transfers.continueTransfer(id))).toContain("Confirm");
  expect(await refusal(transfers.confirmTransfer(id, "0".repeat(64)))).toContain("not the file");

  expect((await apply(id)).transfer).toMatchObject({ state: "done", counts: { applied: 3 } });
  expect(await load("SAMPLE-001")).toMatchObject({
    publication: "draft",
    slug: "sample-blue-sapphire-sample-001",
    caratMilli: 1520,
    widthMicron: 5905,
    priceUsdMinor: 85_000,
    priceLkrMinor: 26_500_000,
  });
  expect(await load("SAMPLE-002")).toMatchObject({
    publication: "draft",
    stock: "reserved",
    reportNumber: "0001234",
    description: '- starts with a dash, "quoted", with a comma\nand a second line',
  });

  // Confirming and continuing again, and even the same file again, do nothing.
  const after = await everything();
  await transfers.confirmTransfer(id, transfer.digest);
  expect(await transfers.continueTransfer(id)).toEqual({ left: 0 });
  const again = await view(await transfers.createImport(file, "again"));
  expect(again.transfer.counts).toMatchObject({ unchanged: 3, ready: 0 });
  expect(await everything()).toEqual(after);
});

test("blank cells keep values, [clear] empties them, and only what differs is saved", async () => {
  const before = await load("VG-001");
  const id = await upload([
    { gem_id: "vg-001", price_usd: "900", colour: "", clarity: "[clear]", weight_ct: "1.520" },
  ]);
  const { rows, transfer } = await view(id);
  expect(rows[0]).toMatchObject({
    reference: "VG-001",
    state: "ready",
    published: true,
    changes: [
      { label: "Clarity", from: "Eye clean", to: "" },
      { label: "Price in USD", from: "850.00", to: "900.00" },
    ],
  });
  expect(transfer.live).toBe(1);
  await apply(id);
  const after = await load("VG-001");
  expect(after).toEqual({
    ...before,
    priceUsdMinor: 90_000,
    clarity: null,
    revision: before.revision + 1,
    updatedAt: after.updatedAt,
  });
  const [event] = await InventoryEvent.find({ gem: before._id }).lean();
  expect(event).toMatchObject({ change: "usd", from: "850.00", to: "900.00" });
});

test("[clear] works however it is typed", async () => {
  await apply(await upload([{ gem_id: "VG-001", clarity: "[Clear]", colour: "[CLEAR]" }]));
  expect(await load("VG-001")).toMatchObject({ clarity: null, colour: null, shape: "Oval" });
  expect((await review({ gem_id: "VG-001", stock: "[Clear]" })).problems).toEqual([
    "Availability: this cannot be cleared.",
  ]);
});

test("a review that cannot be saved leaves nothing behind", async () => {
  const id = await upload([{ gem_id: "VG-001", colour: "Red" }]);
  await apply(id);
  const lines = await TransferRow.countDocuments();
  const failure = vi.spyOn(Transfer, "create");
  failure.mockRejectedValueOnce(new Error("offline"));
  await expect(transfers.createRestore(id)).rejects.toThrow("offline");
  failure.mockRejectedValueOnce(new Error("offline"));
  await expect(upload([{ gem_id: "VG-002", colour: "Red" }])).rejects.toThrow("offline");
  failure.mockRestore();
  expect(await TransferRow.countDocuments()).toBe(lines);
  expect(await Transfer.countDocuments()).toBe(1);
});

test("lines with mistakes are explained, and nothing can be applied", async () => {
  const quarantined = await Asset.findOne({ state: "quarantined" }).lean();
  const problem = async (cells: Cells) => (await review(cells)).problems.join(" ");
  expect(await problem({ gem_id: "", name: "x" })).toContain("required");
  expect(await problem({ gem_id: "A_1", name: "x" })).toContain("Gem ID");
  expect(await problem({ gem_id: "A".repeat(41), name: "x" })).toContain("Gem ID");
  expect(await problem({ gem_id: "N-1" })).toBe("Name: Enter a name");
  expect(await problem({ gem_id: "N-1", name: "x", revision: "2" })).toContain("No stone has");
  expect(await problem({ gem_id: "N-1", name: "x", listing: "published" })).toContain("draft");
  expect(await problem({ gem_id: "VG-001", category: "rubies" })).toContain("“rubies”");
  expect(await problem({ gem_id: "VG-001", price_usd: "1.005" })).toMatch(/^Price in USD: .*2 decimal/);
  expect(await problem({ gem_id: "VG-001", price_lkr: "265,000" })).toMatch(/^Price in LKR: .*commas/);
  expect(await problem({ gem_id: "VG-001", weight_ct: "-1" })).toMatch(/^Weight/);
  expect(await problem({ gem_id: "VG-001", stock: "gone" })).toContain("Availability");
  expect(await problem({ gem_id: "VG-001", treatment: "baked" })).toMatch(/^Treatment/);
  expect(await problem({ gem_id: "VG-001", featured: "maybe" })).toContain("yes or no");
  expect(await problem({ gem_id: "VG-001", name: "[clear]" })).toContain("cannot be cleared");
  expect(await problem({ gem_id: "VG-001", listing: "draft" })).toContain("is published");
  expect(await problem({ gem_id: "VG-001", report_id: "x" })).toMatch(/^Report for visitors/);
  // The rules of the gem editor.
  expect(await problem({ gem_id: "VG-001", price_usd: "[clear]" })).toBe("Enter the USD price.");
  expect(await problem({ gem_id: "VG-001", photo_ids: "[clear]" })).toContain("cover");
  expect(await problem({ gem_id: "VG-003", treatment_details: "Oiled" })).toContain("would not see");
  expect(await problem({ gem_id: "VG-005", stock: "available" })).toContain("in the editor");
  expect(await problem({ gem_id: "VG-007", colour: "Blue" })).toContain("Restore this listing");
  // Only approved files, and no address is ever opened.
  expect(await problem({ gem_id: "VG-001", photo_ids: "f".repeat(24) })).toContain("not an approved");
  expect(await problem({ gem_id: "VG-001", photo_ids: String(quarantined!._id) })).toContain(
    "not an approved",
  );
  expect(await problem({ gem_id: "VG-001", photo_ids: "https://example.com/a.jpg" })).toMatch(
    /^Photographs/,
  );

  const id = await upload([
    { gem_id: "VG-001", colour: "Red" },
    { gem_id: "VG-002", colour: "Red" },
    { gem_id: "vg-002", colour: "Green" },
  ]);
  const { transfer, rows } = await view(id);
  expect(transfer.counts).toMatchObject({ error: 2, ready: 1 });
  expect(rows.map(({ line }) => line)).toEqual([3, 4, 2]);
  expect(await refusal(transfers.confirmTransfer(id, transfer.digest))).toContain("problems");
  expect((await load("VG-001")).colour).toBe("Blue");
});

test("approved photographs can be used by a new stone", async () => {
  const { gallery } = await load("VG-001");
  const { rows } = await apply(
    await upload([{ gem_id: "N-1", name: "New", photo_ids: gallery.join(" ") }]),
  );
  expect(rows[0].state).toBe("applied");
  const gem = await load("N-1");
  expect(gem.gallery.map(String)).toEqual(gallery.map(String));
  expect(String(gem.cover)).toBe(String(gallery[0]));
});

test("a changed claim loses its evidence, with a warning, and undoing brings it back", async () => {
  const before = await load("VG-001");
  const id = await upload([{ gem_id: "VG-001", origin: "Elsewhere" }]);
  expect((await view(id)).rows[0].warnings).toHaveLength(1);
  await apply(id);
  expect((await load("VG-001")).originEvidence).toBeNull();
  await apply(await transfers.createRestore(id));
  const after = await load("VG-001");
  expect(after).toEqual({ ...before, revision: before.revision + 2, updatedAt: after.updatedAt });
});

test("an old export cannot undo newer changes", async () => {
  const { body } = await transfers.exportGems(all, "csv");
  await edit("VG-001", { priceUsd: "999" });
  const { transfer, rows } = await view(await transfers.createImport(body, "old.csv"));
  expect(transfer.counts).toMatchObject({ conflict: 1, unchanged: 5 });
  expect(rows[0]).toMatchObject({ reference: "VG-001", state: "conflict" });
  expect(canConfirm(transfer)).toBe(false);
});

test("a stone changed after the review stops the confirmation, or is left alone", async () => {
  const rows = [
    { gem_id: "VG-001", colour: "Red" },
    { gem_id: "VG-002", colour: "Red" },
    { gem_id: "N-1", name: "New" },
  ];
  const early = await upload(rows);
  await edit("VG-001", { shape: "Pear" });
  const { digest } = (await view(early)).transfer;
  expect(await refusal(transfers.confirmTransfer(early, digest))).toContain("VG-001");
  expect((await view(early)).transfer.state).toBe("review");

  const late = await upload(rows);
  await transfers.confirmTransfer(late, digest);
  await edit("VG-001", { shape: "Round" });
  await gems.createGem({ reference: "N-1", slug: "taken", name: "Mine" });
  await finish(late);
  const result = await view(late);
  expect(result.transfer).toMatchObject({
    state: "done",
    counts: { conflict: 1, refused: 1, applied: 1 },
  });
  expect(await load("VG-001")).toMatchObject({ colour: "Blue", shape: "Round" });
  expect((await load("N-1")).name).toBe("Mine");
  expect((await load("VG-002")).colour).toBe("Red");
});

test("an interrupted import goes on where it stopped, without repeating a line", async () => {
  const rows = Array.from({ length: 45 }, (_, n) => ({ gem_id: `B-${n + 1}`, name: `Stone ${n}` }));
  const id = await upload(rows);
  await transfers.confirmTransfer(id, (await view(id)).transfer.digest);
  expect(await transfers.continueTransfer(id)).toEqual({ left: 25 });

  // The connection to the database breaks in the middle of the second batch.
  const save = vi.spyOn(Gem.prototype, "save");
  let calls = 0;
  const original = save.getMockImplementation() ?? Object.getPrototypeOf(Gem.prototype).save;
  save.mockImplementation(function (this: unknown, ...args: unknown[]) {
    calls += 1;
    if (calls === 4) throw new Error("Connection lost");
    return Reflect.apply(original, this, args);
  } as never);
  await expect(transfers.continueTransfer(id)).rejects.toThrow("Connection lost");
  save.mockRestore();
  expect((await view(id)).transfer).toMatchObject({
    state: "applying",
    counts: { applied: 23, ready: 22 },
  });

  // Two open tabs continue at once.
  await Promise.all([finish(id), finish(id)]);
  expect((await view(id)).transfer).toMatchObject({ state: "done", counts: { applied: 45 } });
  const added = await Gem.find({ reference: /^B-/ }).lean();
  expect(added).toHaveLength(45);
  expect(added.every(({ revision }) => revision === 1)).toBe(true);
});

test("undoing puts back what the import changed and protects later work", async () => {
  const before = await everything();
  const id = await upload([
    { gem_id: "VG-001", price_usd: "1", stock: "sold", description: "New words" },
    { gem_id: "VG-002", price_usd: "2" },
    { gem_id: "VG-003", price_usd: "3" },
    { gem_id: "N-1", name: "New" },
    { gem_id: "N-2", name: "Kept" },
  ]);
  await apply(id);
  await edit("VG-002", { priceUsd: "777" });
  await edit("N-2", { colour: "Blue" });

  const restore = await transfers.createRestore(id);
  const { transfer, rows } = await view(restore);
  expect(transfer).toMatchObject({ kind: "restore", state: "review", source: id });
  expect(transfer.counts).toMatchObject({ ready: 3, conflict: 2 });
  expect(rows.map(({ reference, action, state }) => [reference, action, state])).toEqual([
    ["VG-002", "edit", "conflict"],
    ["N-2", "archive", "conflict"],
    ["VG-001", "edit", "ready"],
    ["VG-003", "edit", "ready"],
    ["N-1", "archive", "ready"],
  ]);
  // Preparing the way back has changed nothing yet.
  expect((await load("VG-001")).stock).toBe("sold");
  await apply(restore);

  const [first] = before;
  const now = await load("VG-001");
  expect(now).toEqual({ ...first, revision: first.revision + 2, updatedAt: now.updatedAt });
  expect((await load("VG-002")).priceUsdMinor).toBe(77_700);
  expect((await load("VG-003")).priceUsdMinor).toBe(12_050);
  expect((await load("N-1")).publication).toBe("archived");
  expect((await load("N-2")).publication).toBe("draft");
  const sale = await InventoryEvent.find({ gem: first._id, change: "stock" }).sort({ _id: 1 }).lean();
  expect(sale.map(({ to, reason }) => [to, reason])).toEqual([
    ["sold", null],
    ["available", "A spreadsheet import was undone."],
  ]);
  // A second try finds nothing left to put back.
  expect((await view(await transfers.createRestore(id))).transfer.counts.ready).toBe(0);
});

test("undoing never brings back a photograph that was withdrawn", async () => {
  const { gallery } = await load("VG-001");
  const id = await upload([{ gem_id: "VG-001", photo_ids: String(gallery[0]) }]);
  await apply(id);
  const removed = (await Asset.findById(gallery[1]).lean())!;
  await withdrawAsset(String(removed._id), removed.revision);
  const { transfer, rows } = await view(await transfers.createRestore(id));
  expect(rows[0].problems).toEqual(["A photograph could not be found."]);
  expect(canConfirm(transfer)).toBe(false);
});

test("the uploaded file and the snapshot stay private and downloadable", async () => {
  const file = await writeTransferFile([{ gem_id: "VG-001", price_usd: "1" }, { gem_id: "N-1", name: "N" }], "csv");
  const id = await transfers.createImport(file, "../../my\nprices.csv");
  const record = (await Transfer.findById(id).lean())!;
  expect(record.fileName).toBe("....myprices.csv");
  expect(JSON.stringify(await view(id))).not.toContain(record.storageKey);
  expect((await transfers.readTransfer(id, "original", "csv"))!.body.equals(file)).toBe(true);
  await apply(id);
  const snapshot = (await transfers.readTransfer(id, "snapshot", "xlsx"))!;
  const { rows } = await readTransferFile(snapshot.body);
  expect(rows.map(({ cells }) => [cells.gem_id, cells.price_usd])).toEqual([["VG-001", "850"]]);
  expect(await transfers.readTransfer("f".repeat(24), "original", "csv")).toBeNull();
  expect(await transfers.readTransfer("nonsense", "snapshot", "csv")).toBeNull();
  expect(await refusal(transfers.discardTransfer(id))).toContain("no longer");
});

test("a replaced file cannot be confirmed, and a discarded review leaves nothing", async () => {
  const id = await upload([{ gem_id: "VG-001", colour: "Red" }]);
  const { storageKey, digest } = (await Transfer.findById(id).lean())!;
  await transfers.discardTransfer(id);
  expect(await readFile(storageKey!)).toBeNull();
  expect(await TransferRow.countDocuments()).toBe(0);

  const other = await upload([{ gem_id: "VG-001", colour: "Red" }]);
  const { storageKey: key } = (await Transfer.findById(other).lean())!;
  const { removeFile } = await import("@/server/media/storage");
  await removeFile(key!);
  await writeFile(key!, Buffer.from("gem_id\nVG-001"));
  expect(await refusal(transfers.confirmTransfer(other, digest))).toContain("no longer there");
});
