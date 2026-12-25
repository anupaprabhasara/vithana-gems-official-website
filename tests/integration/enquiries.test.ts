import mongoose from "mongoose";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { POST as postContact } from "@/app/api/contact/route";
import { POST as postQuotation } from "@/app/api/quotations/route";
import type { EnquiryAnswer } from "@/lib/enquiry";
import { defaultStoreSettings } from "@/lib/settings";
import { changeStock, updateGem } from "@/server/admin/gems";
import { Enquiry } from "@/server/models/enquiry";
import { Gem } from "@/server/models/gem";
import { RateCount } from "@/server/models/rate-count";
import { StoreSettingsModel } from "@/server/models/store-settings";
import { senderAddress } from "@/server/rate-limit";
import { seedDemoData } from "../../scripts/fixtures";
import { setUpTestDatabase } from "../setup/database";
import { contactInput, newKey, quotationInput } from "../setup/enquiry";

vi.mock("@/server/admin/access", () => ({ requireAdmin: async () => {} }));

setUpTestDatabase();
beforeEach(async () => {
  await seedDemoData();
  for (const { collection } of [Enquiry, RateCount, StoreSettingsModel]) {
    await collection.deleteMany({});
  }
});
afterEach(() => vi.restoreAllMocks());

const request = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("https://shop.test/api", {
    method: "POST",
    headers: {
      host: "shop.test",
      origin: "https://shop.test",
      "content-type": "application/json",
      ...headers,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
const read = async (response: Response) => ({
  status: response.status,
  ...((await response.json()) as EnquiryAnswer),
});
const quote = async (body: unknown, headers?: Record<string, string>) =>
  read(await postQuotation(request(body, headers)));
const contact = async (body: unknown, headers?: Record<string, string>) =>
  read(await postContact(request(body, headers)));

const stone = async (reference = "VG-001") => (await Gem.findOne({ reference }).lean())!;
const edit = async (input: unknown) => {
  const { _id, revision } = await stone();
  return updateGem(String(_id), revision, input);
};
const sell = async () => {
  const { _id, revision } = await stone();
  return changeStock(String(_id), revision, { to: "sold", correction: null });
};
const saved = () => Enquiry.countDocuments();

test("a request without an offer is saved with the stone and no change of stock", async () => {
  const before = await stone();
  const answer = await quote(quotationInput({ message: "Is it still here?" }));
  expect(answer).toEqual({
    status: 200,
    ok: true,
    reference: expect.stringMatching(/^Q-[2-9B-Z]{4}-[2-9B-Z]{4}$/),
  });
  const record = (await Enquiry.findOne().lean())!;
  expect(record).toMatchObject({
    kind: "quotation",
    state: "new",
    name: "Test Visitor",
    email: "visitor@example.com",
    country: "LK",
    phone: "+94771234567",
    contactMethod: "email",
    message: "Is it still here?",
    subject: null,
    quote: {
      gem: before._id,
      gemRevision: before.revision,
      reference: "VG-001",
      name: "Demo Blue Sapphire",
      caratMilli: 1520,
      origin: "Demo origin",
      currency: "USD",
      listedMinor: 85_000,
      offerMinor: null,
    },
  });
  expect(record.createdAt).toBeInstanceOf(Date);
  const after = await stone();
  expect(after).toEqual({ ...before, quotationCount: before.quotationCount + 1 });
});

test("an offer in rupees keeps its currency, and later edits do not reach it", async () => {
  await quote(
    quotationInput({ currency: "LKR", seenPriceMinor: 26_500_000, offer: "250,000" }),
  );
  await edit({ priceLkr: "270000", name: "Another name" });
  expect((await Enquiry.findOne().lean())!.quote).toMatchObject({
    currency: "LKR",
    listedMinor: 26_500_000,
    offerMinor: 25_000_000,
    name: "Demo Blue Sapphire",
  });
  const record = (await Enquiry.findOne())!;
  record.set("quote.listedMinor", 1);
  await expect(record.save()).rejects.toThrow("immutable");
});

test("claims without evidence are not saved as if they had been shown", async () => {
  expect(await quote(quotationInput({ reference: "VG-002" }))).toMatchObject({ ok: true });
  expect((await Enquiry.findOne().lean())!.quote).toMatchObject({
    origin: null,
    treatment: null,
    classification: null,
  });
});

test("the server enforces the store's phone rule", async () => {
  const input = quotationInput({ phone: "" });
  expect(await quote(input)).toMatchObject({
    status: 400,
    problems: { phone: expect.any(String) },
  });
  await StoreSettingsModel.create({
    _id: "store",
    ...defaultStoreSettings,
    phoneOrWhatsApp: "optional-for-email-reply",
  });
  expect(await quote(input)).toMatchObject({ ok: true });
  expect((await Enquiry.findOne().lean())!.phone).toBeNull();
  expect(await quote(quotationInput({ phone: "", contactMethod: "whatsapp" }))).toMatchObject({
    status: 400,
  });
});

test("an identical repeat gets the same answer, even after a new price and a sale", async () => {
  const input = quotationInput();
  const first = await quote(input);
  expect(await quote(input)).toEqual(first);
  await edit({ priceUsd: "900" });
  expect(await quote(input)).toEqual(first);
  await sell();
  expect(await quote(input)).toEqual(first);
  expect(await saved()).toEqual(1);
  expect((await stone()).stock).toBe("sold");

  expect(await quote({ ...input, submissionKey: newKey() })).toMatchObject({
    status: 409,
    code: "unavailable",
  });
});

test("a key cannot be used again for something else", async () => {
  const input = quotationInput();
  const { reference } = (await quote(input)) as { reference: string };
  for (const answer of [
    await quote({ ...input, offer: "800" }),
    await contact(contactInput({ submissionKey: input.submissionKey })),
  ]) {
    expect(answer).toMatchObject({ status: 409, code: "key-reused" });
    expect(JSON.stringify(answer)).not.toContain(reference);
  }
  expect(await saved()).toEqual(1);
});

test("clicks at the same moment save one record", async () => {
  const input = quotationInput();
  const message = contactInput();
  const answers = await Promise.all([
    // Together these stay below the limit for one mailbox.
    ...Array.from({ length: 4 }, () => quote(input)),
    ...Array.from({ length: 4 }, () => contact(message)),
  ]);
  expect(answers.every(({ ok }) => ok)).toBe(true);
  expect(new Set(answers.map((answer) => answer.ok && answer.reference)).size).toBe(2);
  expect(await saved()).toEqual(2);
});

test.each([
  ["a sale", { stock: "sold" }, "unavailable"],
  ["a new price", { priceUsdMinor: 90_000 }, "price-changed"],
])("%s that is being saved at the same moment wins", async (_name, change, code) => {
  const session = await mongoose.connection.startSession();
  session.startTransaction();
  await Gem.updateOne({ reference: "VG-001" }, { $set: change }, { session });
  // The stone still looks available to everyone else.
  const answer = quote(quotationInput());
  await new Promise((resolve) => setTimeout(resolve, 300));
  await session.commitTransaction();
  await session.endSession();
  expect(await answer).toMatchObject({ status: 409, code });
  expect(await saved()).toEqual(0);
});

test.each(["VG-004", "VG-005", "VG-006", "VG-007", "VG-999"])(
  "%s is reserved, sold, hidden or missing and gives one same answer",
  async (reference) => {
    const { priceUsdMinor } = (await Gem.findOne({ reference }).lean()) ?? {};
    const input = quotationInput({ reference, seenPriceMinor: priceUsdMinor ?? 100 });
    expect(await quote(input)).toEqual({
      status: 409,
      ok: false,
      code: "unavailable",
      message: expect.any(String),
    });
    expect(await saved()).toEqual(0);
  },
);

test("only a change of the price on show needs a second look", async () => {
  await edit({ priceLkr: "270000" });
  expect(await quote(quotationInput())).toMatchObject({ ok: true });
  await edit({ priceUsd: "0.50" });
  const invented = quotationInput({ seenPriceMinor: 1 });
  expect(await quote(invented)).toMatchObject({ status: 409, code: "price-changed" });
  expect(await quote({ ...invented, seenPriceMinor: 50 })).toMatchObject({ ok: true });
});

test("a general message needs only four fields", async () => {
  expect(await contact(contactInput())).toMatchObject({
    ok: true,
    reference: expect.stringMatching(/^M-/),
  });
  expect(await Enquiry.findOne().lean()).toMatchObject({
    kind: "contact",
    subject: "Opening hours",
    message: "When are you open?",
    country: null,
    phone: null,
    quote: null,
  });
  expect(await saved()).toEqual(1);
});

test("a failure saves nothing, says so and logs no personal details", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(Enquiry, "create").mockRejectedValueOnce(
    new Error("Failed while saving visitor@example.com"),
  );
  const input = quotationInput();
  expect(await quote(input)).toMatchObject({ status: 503, code: "failed" });
  expect(await saved()).toEqual(0);
  expect((await stone()).quotationCount).toBe(0);
  expect(JSON.stringify(log.mock.calls)).not.toContain("visitor");
  expect(await quote(input)).toMatchObject({ ok: true });
});

test("database operators and fields of the server are refused", async () => {
  const operator = { $ne: null };
  for (const change of [
    { reference: operator },
    { submissionKey: operator },
    { seenPriceMinor: { $gt: 0 } },
    { email: operator },
    { state: "won" },
    { erasedAt: null },
    { quote: { listedMinor: 1 } },
    { "$set": { stock: "sold" } },
  ]) {
    expect(await quote(quotationInput(change))).toMatchObject({ status: 400, code: "invalid" });
    if (!("reference" in change || "seenPriceMinor" in change)) {
      expect(await contact(contactInput(change))).toMatchObject({ status: 400 });
    }
  }
  expect(await saved()).toEqual(0);
});

test("one address and one mailbox each have an hourly limit", async () => {
  const from = (address: string) => ({ "x-forwarded-for": address });
  const first = contactInput({ email: "0@example.com" });
  await contact(first, from("203.0.113.5"));
  for (let index = 1; index < 20; index++) {
    const input = contactInput({ email: `${index}@example.com` });
    expect(await contact(input, from("203.0.113.5"))).toMatchObject({ ok: true });
  }
  const response = await postContact(
    request(contactInput({ email: "new@example.com" }), from("203.0.113.5")),
  );
  expect(response.status).toBe(429);
  expect(response.headers.get("retry-after")).toBe("3600");
  // An identical repeat is not a new request.
  expect(await contact(first, from("203.0.113.5"))).toMatchObject({ ok: true });

  for (let index = 0; index < 10; index++) {
    await contact(contactInput(), from(`198.51.100.${index}`));
  }
  const again = contactInput({ email: "VISITOR@example.com" });
  expect(await contact(again, from("198.51.100.99"))).toMatchObject({ status: 429 });

  const stored = JSON.stringify(await RateCount.find().lean());
  expect(stored).not.toMatch(/203\.0|visitor/i);
});

test("requests that did not come from the form are refused", async () => {
  const body = contactInput();
  expect(await contact(body, { origin: "https://evil.test" })).toMatchObject({ status: 403 });
  expect(await contact(body, { origin: "null" })).toMatchObject({ status: 403 });
  expect(await contact(body, { "content-type": "text/plain" })).toMatchObject({ status: 415 });
  expect(await contact("{")).toMatchObject({ status: 400 });
  expect(await contact(`"${"x".repeat(20_000)}"`)).toMatchObject({ status: 413 });
  expect(await contact({ ...body, website: "spam" })).toMatchObject({
    status: 400,
    problems: { website: expect.any(String) },
  });
  expect(await saved()).toEqual(0);
  const response = await postContact(request(body));
  expect(response.headers.get("cache-control")).toBe("no-store");
});

test("the longest message in any script fits", async () => {
  expect(await contact(contactInput({ message: "අ".repeat(2000) }))).toMatchObject({ ok: true });
});

test("one network of IPv6 addresses counts as one sender", () => {
  const from = (address: string) =>
    senderAddress(request("{}", { "x-forwarded-for": address }));
  expect(from("203.0.113.5, 10.0.0.1")).toBe("203.0.113.5");
  expect(from("2001:db8:1:2::9")).toBe(from("2001:0db8:0001:0002:aaaa:bbbb:cccc:dddd"));
  expect(from("2001:db8::1")).toBe("2001:db8:0:0");
  expect(from("::1")).toBe("0:0:0:0");
  expect(senderAddress(request("{}"))).toBe("unknown");
});
