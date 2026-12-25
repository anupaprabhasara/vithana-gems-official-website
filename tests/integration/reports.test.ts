import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { EnquiryState } from "@/lib/enquiry";
import { POST } from "@/app/api/counts/route";
import { getBusinessReport } from "@/server/admin/business-report";
import { listDrafts, listRecentGems } from "@/server/admin/gem-views";
import { requestQuotation, sendMessage } from "@/server/enquiries";
import { countSource, recordMeasurement } from "@/server/measure";
import { Category } from "@/server/models/category";
import { DailyCount, type CountSource } from "@/server/models/daily-count";
import { Enquiry } from "@/server/models/enquiry";
import { Gem } from "@/server/models/gem";
import { RateCount } from "@/server/models/rate-count";
import { seedDemoData } from "../../scripts/fixtures";
import { setUpTestDatabase } from "../setup/database";
import { contactInput, quotationInput } from "../setup/enquiry";

vi.mock("@/server/admin/access", () => ({ requireAdmin: async () => {} }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: "localhost" }) }));

setUpTestDatabase();
beforeEach(async () => {
  await seedDemoData();
  for (const { collection } of [Enquiry, RateCount, DailyCount]) await collection.deleteMany({});
});
afterEach(() => vi.unstubAllEnvs());

const HOUR = 3_600_000;
const march = { from: "2026-03-01", to: "2026-03-31" };
const noon = new Date("2026-03-10T06:30:00Z");
const idOf = async (reference: string) => String((await Gem.findOne({ reference }).lean())!._id);
const put = (key: string, count: number, day = "2026-03-10", source: CountSource = "test") =>
  DailyCount.create({ _id: `${source}:${day}:gem:${key}`, source, day, kind: "gem", key, count });

type Past = { state?: EnquiryState; at?: Date; wait?: number | null; country?: string };
async function past(
  answer: Awaited<ReturnType<typeof requestQuotation>>,
  { state = "new", at = noon, wait = null, country }: Past,
) {
  if (!answer.ok) throw new Error(answer.message);
  const firstContactAt = wait === null ? null : new Date(at.getTime() + wait);
  await Enquiry.collection.updateOne(
    { reference: answer.reference },
    { $set: { state, createdAt: at, firstContactAt, ...(country && { country }) } },
  );
}
const person = () => ({ email: `${crypto.randomUUID()}@example.com` });
const ask = async (change: Past = {}) =>
  past(await requestQuotation(quotationInput(person()), crypto.randomUUID()), change);
const write = async (change: Past = {}) =>
  past(await sendMessage(contactInput(person()), crypto.randomUUID()), change);

test("200 views, 10 quotations, 3 won and 2 lost give 5 per 100 and 60%", async () => {
  const [first, second] = [await idOf("VG-001"), await idOf("VG-002")];
  await put(first, 90);
  await put(first, 30, "2026-03-31");
  await put(second, 80, "2026-03-01");
  // Outside the period, and from the other source.
  await put(second, 1000, "2026-04-01");
  await put(first, 1000, "2026-03-10", "live");
  const states = ["won", "won", "won", "lost", "lost", "quoted", "contacted", "new", "new", "new"] as const;
  for (const state of states) await ask({ state });
  await write();

  const report = await getBusinessReport(march);
  expect(report).toMatchObject({
    source: "test",
    gemViews: 200,
    quotesPerHundredViews: 5,
    quotesWhileCounting: 10,
    won: 3,
    lost: 2,
    wonShare: 60,
  });
  expect(report.topGems).toMatchObject([
    { reference: "VG-001", views: 120, quotations: 10 },
    { reference: "VG-002", views: 80, quotations: 0 },
  ]);
  expect(report.states.quotation).toEqual([
    { state: "new", count: 3 },
    { state: "contacted", count: 1 },
    { state: "quoted", count: 1 },
    { state: "won", count: 3 },
    { state: "lost", count: 2 },
  ]);
  // Messages are counted apart.
  expect(report.states.contact.map(({ count }) => count)).toEqual([1, 0, 0]);
  expect(report.answers.contact.received).toBe(1);
  expect(JSON.stringify(report)).not.toMatch(/example\.com|Test Visitor|minor|USD/i);
});

test("an empty period has no rates and no invented zeros per cent", async () => {
  const report = await getBusinessReport(march);
  expect(report).toMatchObject({
    countedSince: null,
    gemViews: 0,
    topGems: [],
    topCategories: [],
    countries: [],
    quotesPerHundredViews: null,
    wonShare: null,
  });
  expect(report.answers.quotation).toMatchObject({ received: 0, unanswered: 0, median: null });
  expect(report.speed.every(({ readings }) => readings === 0)).toBe(true);
  await expect(getBusinessReport({ from: "2020-01-01", to: "2026-01-01" })).rejects.toThrow("one year");
  await expect(getBusinessReport({ from: "2026-02-01", to: "2026-01-01" })).rejects.toThrow("one year");
});

test("days begin and end at midnight in Sri Lanka", async () => {
  // 18:30 in London is midnight in Sri Lanka.
  const moments = ["2026-02-28T18:29:59Z", "2026-02-28T18:30:00Z", "2026-03-31T18:29:59Z", "2026-03-31T18:30:00Z"];
  for (const moment of moments) {
    await recordMeasurement({ gem: "VG-001" }, "test", "desktop", new Date(moment));
    await ask({ at: new Date(moment) });
  }
  const report = await getBusinessReport(march);
  expect(report.gemViews).toBe(2);
  expect(report.answers.quotation.received).toBe(2);
  expect(await DailyCount.distinct("day")).toEqual(["2026-02-28", "2026-03-01", "2026-03-31", "2026-04-01"]);
});

test("requests from before the counting are left out of the rate only", async () => {
  await put(await idOf("VG-001"), 10, "2026-03-20");
  await ask({ at: noon });
  await ask({ at: new Date("2026-03-21T06:30:00Z") });
  expect(await getBusinessReport(march)).toMatchObject({
    countedSince: "2026-03-20",
    quotesWhileCounting: 1,
    quotesPerHundredViews: 10,
    answers: { quotation: { received: 2 } },
  });
});

test("the first answer is timed from the request, and countries are ranked", async () => {
  for (const wait of [HOUR, 24 * HOUR, 25 * HOUR, 72 * HOUR, 100 * HOUR]) await ask({ wait, state: "contacted" });
  await ask({ state: "lost", country: "DE" });
  await write({ wait: 2 * HOUR, state: "replied" });
  await write();
  const { answers, countries, otherCountries } = await getBusinessReport(march);
  expect(answers.quotation).toEqual({
    received: 6,
    withinDay: 2,
    withinThreeDays: 2,
    later: 1,
    unanswered: 1,
    median: 25 * HOUR,
  });
  expect(answers.contact).toMatchObject({ received: 2, withinDay: 1, unanswered: 1, median: 2 * HOUR });
  expect(countries).toEqual([
    { name: "Sri Lanka", count: 5 },
    { name: "Germany", count: 1 },
  ]);
  expect(otherCountries).toBe(0);
});

const browser = "Mozilla/5.0 (Macintosh) Safari/605.1.15";
const post = (body: unknown, headers: Record<string, string> = {}) =>
  POST(
    new Request("http://localhost/api/counts", {
      method: "POST",
      body: JSON.stringify(body),
      headers: { host: "localhost", origin: "http://localhost", "user-agent": browser, ...headers },
    }),
  );
const total = async () =>
  (await DailyCount.find().lean()).reduce((sum, { count }) => sum + count, 0);

test("views are added up without anything about the visitor", async () => {
  const answers = await Promise.all(
    Array.from({ length: 8 }, () => post({ gem: "VG-001" }, { "x-forwarded-for": "203.0.113.9" })),
  );
  expect(answers.map(({ status }) => status)).toEqual(Array(8).fill(204));
  await post({ category: "demo-sapphires" });
  await post({ vital: "LCP", rating: "good" }, { "user-agent": "iPhone Mobile Safari" });
  await post({ vital: "LCP", rating: "poor" });
  const records = await DailyCount.find().lean();
  expect(records.map(({ kind, count }) => [kind, count]).sort()).toEqual([
    ["category", 1],
    ["gem", 8],
    ["vital", 1],
    ["vital", 1],
  ]);
  for (const record of records) {
    expect(Object.keys(record).sort()).toEqual(["_id", "count", "day", "key", "kind", "source"]);
  }
  expect(JSON.stringify(records)).not.toContain("203.0.113");
  expect(await RateCount.countDocuments()).toBe(0);

  const { day } = records[0];
  const report = await getBusinessReport({ from: day, to: day });
  const category = (await Category.findOne({ slug: "demo-sapphires" }).lean())!;
  expect(report.topCategories).toEqual([{ id: String(category._id), name: category.name, views: 1 }]);
  expect(report.speed.filter(({ readings }) => readings)).toMatchObject([
    { vital: "LCP", device: "mobile", counts: { good: 1, poor: 0 }, readings: 1 },
    { vital: "LCP", device: "desktop", counts: { good: 0, poor: 1 }, readings: 1 },
  ]);
});

test("personal values, hidden stones, programs and the administrator are not counted", async () => {
  for (const body of [
    { gem: "VG-001", email: "visitor@example.com" },
    { gem: "VG-001", name: "Test Visitor" },
    { vital: "LCP", rating: "good", url: "/contact" },
    { message: "Hello" },
    null,
  ]) {
    expect((await post(body)).status).toBe(400);
  }
  expect((await post({ gem: "VG-001" }, { origin: "https://elsewhere.example" })).status).toBe(403);
  const hidden = (await Gem.findOne({ publication: "draft" }).lean())!.reference;
  expect((await post({ gem: hidden })).status).toBe(204);
  expect((await post({ gem: "NO-SUCH" })).status).toBe(204);
  for (const headers of [
    { "user-agent": "Googlebot/2.1" },
    { "user-agent": `${browser} Chrome-Lighthouse` },
    { "sec-gpc": "1" },
    { dnt: "1" },
    { cookie: "currency=USD; vithana_admin=abc" },
  ] as Record<string, string>[]) {
    expect((await post({ gem: "VG-001" }, headers)).status).toBe(204);
  }
  expect(await total()).toBe(0);
});

test("one sender cannot swell the totals without end", async () => {
  await Promise.all(
    Array.from({ length: 620 }, () => post({ gem: "VG-001" }, { "x-forwarded-for": "198.51.100.7" })),
  );
  expect(await total()).toBe(600);
});

test("only the public site itself counts as live", () => {
  const from = (host: string) => countSource({ headers: new Headers({ host }) });
  vi.stubEnv("NODE_ENV", "production");
  // A database on this computer is never the real one.
  expect(from("vithanagems.com")).toBe("test");
  vi.stubEnv("MONGODB_URI", "mongodb+srv://cluster.example.net/vithana");
  expect(from("vithanagems.com")).toBe("live");
  expect(from("www.vithanagems.com")).toBe("live");
  expect(from("preview.example.app")).toBe("test");
  expect(from("localhost:3000")).toBe("test");
  vi.stubEnv("NODE_ENV", "development");
  expect(from("vithanagems.com")).toBe("test");
});

test("the overview names what drafts need and what changed last", async () => {
  const [draft] = await listDrafts(5);
  await Gem.updateOne({ _id: draft.id }, { $set: { priceLkrMinor: null, cover: null } });
  const [after] = await listDrafts(5);
  expect(after.missing).toEqual(
    expect.arrayContaining(["Choose an approved cover photograph.", "Enter the LKR price."]),
  );
  expect((await listRecentGems(1))[0].id).toBe(draft.id);
});
