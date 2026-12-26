import { beforeEach, expect, test, vi } from "vitest";
import { sriLankanDay } from "@/lib/time";
import { getEnquiry, listEnquiries, type EnquiryListQuery } from "@/server/admin/enquiries";
import { changeStock, updateGem } from "@/server/admin/gems";
import { addNote, countInbox, moveEnquiry, setFollowUp } from "@/server/admin/inbox";
import { requestQuotation, sendMessage } from "@/server/enquiries";
import { Enquiry } from "@/server/models/enquiry";
import { Gem } from "@/server/models/gem";
import { RateCount } from "@/server/models/rate-count";
import { seedDemoData } from "../../scripts/fixtures";
import { setUpTestDatabase } from "../setup/database";
import { contactInput, quotationInput } from "../setup/enquiry";

vi.mock("@/server/admin/access", () => ({ requireAdmin: async () => {} }));

setUpTestDatabase();
beforeEach(async () => {
  await seedDemoData();
  for (const { collection } of [Enquiry, RateCount]) await collection.deleteMany({});
});

async function ask(change: Record<string, unknown> = {}) {
  const answer = await requestQuotation(quotationInput(change), crypto.randomUUID());
  if (!answer.ok) throw new Error(answer.message);
  return answer.reference;
}
async function write(change: Record<string, unknown> = {}) {
  const answer = await sendMessage(contactInput(change), crypto.randomUUID());
  if (!answer.ok) throw new Error(answer.message);
  return answer.reference;
}
const view = async (reference: string) => (await getEnquiry(reference))!;
const list = async (change: Partial<EnquiryListQuery> = {}) =>
  (
    await listEnquiries({
      kind: "quotation",
      search: "",
      state: "any",
      from: null,
      to: null,
      due: false,
      page: 1,
      ...change,
    })
  ).enquiries.map(({ reference }) => reference);
/** Sets what the seller cannot, such as a date in the past. */
const force = (reference: string, change: object) =>
  Enquiry.collection.updateOne({ reference }, { $set: change });

const today = () => sriLankanDay(new Date());
const NEXT_YEAR = `${Number(today().slice(0, 4)) + 1}-06-15`;

test("a quote moves on, keeps every step and the time of the first answer", async () => {
  const reference = await ask({ offer: "800" });
  const original = (await Enquiry.findOne({ reference }).lean())!;
  expect(await view(reference)).toMatchObject({ state: "new", revision: 1, history: [] });

  await moveEnquiry(reference, 1, "contacted");
  const first = (await Enquiry.findOne({ reference }).lean())!.firstContactAt;
  expect(first).toBeInstanceOf(Date);
  await moveEnquiry(reference, 2, "quoted");
  await moveEnquiry(reference, 3, "lost");
  // A mistake is put right by another step, not by removing one.
  await moveEnquiry(reference, 4, "won");

  const saved = (await Enquiry.findOne({ reference }).lean())!;
  expect(saved.history.map(({ from, to }) => [from, to])).toEqual([
    ["new", "contacted"],
    ["contacted", "quoted"],
    ["quoted", "lost"],
    ["lost", "won"],
  ]);
  expect(saved.firstContactAt).toEqual(first);
  expect(saved.quote).toEqual(original.quote);
  expect((await Gem.findOne({ reference: "VG-001" }).lean())!.stock).toBe("available");
});

test("each kind has its own states, and none returns to new", async () => {
  const quote = await ask();
  const message = await write();
  await expect(moveEnquiry(quote, 1, "replied")).rejects.toThrow("cannot be given");
  await expect(moveEnquiry(message, 1, "won")).rejects.toThrow("cannot be given");
  await expect(moveEnquiry(message, 1, "new")).rejects.toThrow("cannot be given");
  await moveEnquiry(message, 1, "closed");
  await expect(moveEnquiry(message, 2, "closed")).rejects.toThrow("already");
  // Closing without an answer is not a first answer.
  expect((await Enquiry.findOne({ reference: message }).lean())!.firstContactAt).toBeNull();
  await moveEnquiry(message, 2, "replied");
  expect((await Enquiry.findOne({ reference: message }).lean())!.firstContactAt).not.toBeNull();
});

test("of two simultaneous changes one is refused, while a note is never lost", async () => {
  const reference = await ask();
  const results = await Promise.allSettled([
    moveEnquiry(reference, 1, "contacted"),
    moveEnquiry(reference, 1, "lost"),
    addNote(reference, "First"),
    addNote(reference, "Second"),
  ]);
  expect(results.slice(0, 2).map(({ status }) => status).sort()).toEqual([
    "fulfilled",
    "rejected",
  ]);
  const saved = (await Enquiry.findOne({ reference }).lean())!;
  expect(saved.history).toHaveLength(1);
  expect(saved.notes.map(({ text }) => text).sort()).toEqual(["First", "Second"]);
  await expect(setFollowUp(reference, 1, NEXT_YEAR)).rejects.toMatchObject({ code: "conflict" });
});

test("notes are dated, checked and shown newest first", async () => {
  const reference = await write();
  await addNote(reference, "  Called twice.\nNo answer. ");
  await addNote(reference, "Sent a video.");
  expect((await view(reference)).notes.map(({ text }) => text)).toEqual([
    "Sent a video.",
    "Called twice.\nNo answer.",
  ]);
  await expect(addNote(reference, "  ")).rejects.toThrow("Write a note");
  await expect(addNote(reference, "x".repeat(2001))).rejects.toThrow("2000");
  await expect(addNote("Q-2222-2222", "Lost")).rejects.toMatchObject({ code: "not-found" });
});

test("a follow-up is due from its own day, and ends with the request", async () => {
  const reference = await ask();
  await expect(setFollowUp(reference, 1, "2020-01-01")).rejects.toThrow("later date");
  await expect(setFollowUp(reference, 1, "2026-02-30")).rejects.toThrow("Enter a date");
  await setFollowUp(reference, 1, NEXT_YEAR);
  expect(await view(reference)).toMatchObject({ followUpOn: NEXT_YEAR, followUpDue: false });
  expect(await list({ due: true })).toEqual([]);

  await setFollowUp(reference, 2, today());
  const older = await ask({ email: "other@example.com" });
  await force(older, { followUpOn: "2020-01-01" });
  expect(await list({ due: true })).toEqual([older, reference]);
  expect((await countInbox()).quotation).toEqual({ new: 2, due: 2 });

  await moveEnquiry(reference, 3, "won");
  expect((await view(reference)).followUpOn).toBeNull();
  expect((await countInbox()).quotation).toEqual({ new: 1, due: 1 });
  // For example to arrange the delivery.
  await setFollowUp(reference, 4, NEXT_YEAR);
  await setFollowUp(reference, 5, null);
  expect((await view(reference)).followUpOn).toBeNull();
});

test("the two kinds are listed apart and can be searched and filtered", async () => {
  const sapphire = await ask();
  const other = await ask({ reference: "VG-002", seenPriceMinor: await priceOf("VG-002") });
  const message = await write({ subject: "Opening (hours)" });
  expect((await list()).sort()).toEqual([sapphire, other].sort());
  expect(await list({ kind: "contact" })).toEqual([message]);
  expect(await list({ search: "vg-001" })).toEqual([sapphire]);
  expect(await list({ search: "blue sapph" })).toContain(sapphire);
  expect(await list({ search: other.slice(2, 6).toLowerCase() })).toEqual([other]);
  // Signs with a meaning in patterns are ordinary text here.
  expect(await list({ kind: "contact", search: "(hours" })).toEqual([message]);
  expect(await list({ search: ".*" })).toEqual([]);
  // Pasted text can bring characters that nobody sees.
  expect(await list({ search: "\0vg-001\0" })).toEqual([sapphire]);

  await moveEnquiry(sapphire, 1, "contacted");
  expect(await list({ state: "contacted" })).toEqual([sapphire]);
  expect(await list({ state: "new" })).toEqual([other]);
  expect(await countInbox()).toEqual({
    quotation: { new: 1, due: 0 },
    contact: { new: 1, due: 0 },
  });

  // 00:10 on the 2nd in Sri Lanka is still the 1st in London.
  await force(sapphire, { createdAt: new Date("2026-03-01T18:40:00Z") });
  await force(other, { createdAt: new Date("2026-03-01T18:20:00Z") });
  expect(await list({ from: "2026-03-02", to: "2026-03-02" })).toEqual([sapphire]);
  expect(await list({ to: "2026-03-01" })).toEqual([other]);
  expect(await list({ to: "2026-03-02" })).toEqual([sapphire, other]);
});

test("a long list has pages without gaps or repeats", async () => {
  const reference = await write();
  const record = (await Enquiry.collection.findOne({ reference }, { projection: { _id: 0 } }))!;
  await Enquiry.collection.insertMany(
    Array.from({ length: 29 }, (_, index) => ({
      ...record,
      reference: `M-TEST-${1000 + index}`,
      submissionKey: `test-${index}`,
    })),
  );
  const pages = [await list({ kind: "contact" }), await list({ kind: "contact", page: 2 })];
  expect(pages.map(({ length }) => length)).toEqual([25, 5]);
  expect(new Set(pages.flat()).size).toBe(30);
});

test("requests saved before the inbox existed still work", async () => {
  const reference = await ask();
  await Enquiry.collection.updateOne(
    { reference },
    { $unset: { revision: 1, history: 1, notes: 1, firstContactAt: 1, followUpOn: 1 } },
  );
  expect(await view(reference)).toMatchObject({
    revision: 1,
    history: [],
    notes: [],
    followUpOn: null,
  });
  await addNote(reference, "An old one");
  await moveEnquiry(reference, 1, "contacted");
  const now = await view(reference);
  expect(now).toMatchObject({ revision: 2, state: "contacted", notes: [{ text: "An old one" }] });
  expect(now.history).toHaveLength(1);
});

test("a new price and a sale leave the quote alone, and only the first sale counts", async () => {
  const lkr = { currency: "LKR", seenPriceMinor: 26_500_000, offer: "250,000" };
  const reference = await ask(lkr);
  const gem = async () => (await Gem.findOne({ reference: "VG-001" }).lean())!;
  await updateGem(String((await gem())._id), (await gem()).revision, { priceLkr: "280000" });
  await moveEnquiry(reference, 1, "won");
  const won = await view(reference);
  expect(won.facts).toContainEqual(["Listed price when asked", "LKR 265,000.00"]);
  expect(won.facts).toContainEqual(["Offer", "LKR 250,000.00"]);
  expect(won.stone).toMatchObject({ stock: "available", price: "LKR 280,000.00" });

  const { id, revision } = won.stone!;
  const sell = () => changeStock(id, revision, { to: "sold", correction: null });
  const sales = await Promise.allSettled([sell(), sell()]);
  expect(sales.map(({ status }) => status).sort()).toEqual(["fulfilled", "rejected"]);
  expect((await view(reference)).stone!.stock).toBe("sold");
  expect((await view(reference)).facts).toEqual(won.facts);
});

const priceOf = async (reference: string) =>
  (await Gem.findOne({ reference }).lean())!.priceUsdMinor;
