import "server-only";
import { Types } from "mongoose";
import { headers } from "next/headers";
import { z } from "zod";
import { countryNames, type CountryCode } from "@/lib/countries";
import { enquiryKinds, enquiryStates, type EnquiryKind, type EnquiryState } from "@/lib/enquiry";
import { ratings, visitDevices, vitals, type Rating, type Vital, type VisitDevice } from "@/lib/measure";
import { addDays, MAX_DAYS, perHundred, type Period } from "@/lib/report";
import { startOfDay } from "@/lib/time";
import { connectDatabase } from "../database";
import { countSource } from "../measure";
import { Category } from "../models/category";
import { DailyCount, type CountKind, type CountSource } from "../models/daily-count";
import { Enquiry } from "../models/enquiry";
import { Gem } from "../models/gem";
import { parse } from "../operations";
import { requireAdmin } from "./access";

const TOP = 10;
const HOUR = 3_600_000;

const periodSchema = z
  .strictObject({ from: z.iso.date(), to: z.iso.date() })
  .refine(({ from, to }) => from <= to && from >= addDays(to, 1 - MAX_DAYS), {
    message: "Choose a period of up to one year.",
  });

export type Answers = {
  received: number;
  /** By the time until the first recorded contact. */
  withinDay: number;
  withinThreeDays: number;
  later: number;
  unanswered: number;
  /** Half of the answered requests waited no longer than this, in milliseconds. */
  median: number | null;
};

export type BusinessReport = {
  source: CountSource;
  /** The first day with a counted view of a stone, or null. */
  countedSince: string | null;
  gemViews: number;
  topGems: { id: string; reference: string; name: string; views: number; quotations: number }[];
  categoryViews: number;
  topCategories: { id: string; name: string | null; views: number }[];
  states: { [Kind in EnquiryKind]: { state: EnquiryState; count: number }[] };
  /** Quotation requests only: a message does not ask for a country. */
  countries: { name: string; count: number }[];
  otherCountries: number;
  answers: Record<EnquiryKind, Answers>;
  /** Quotation requests for every hundred views, over the days that were counted. */
  quotesPerHundredViews: number | null;
  /** Quotation requests on those days. */
  quotesWhileCounting: number;
  won: number;
  lost: number;
  wonShare: number | null;
  speed: { vital: Vital; device: VisitDevice; counts: Record<Rating, number>; readings: number }[];
};

/** Everything on the reports page. The database adds up; only totals leave it. */
export async function getBusinessReport(input: Period): Promise<BusinessReport> {
  await requireAdmin();
  const { from, to } = parse(periodSchema, input);
  const source = countSource({ headers: await headers() });
  await connectDatabase();
  const [gems, categories, speed, first, enquiries] = await Promise.all([
    rank(source, "gem", from, to),
    rank(source, "category", from, to),
    readSpeed(source, from, to),
    DailyCount.findOne({ source, kind: "gem" }).sort({ day: 1 }).lean(),
    summariseEnquiries(from, to),
  ]);
  const countedSince = first?.day ?? null;
  const counted = countedSince && countedSince > from ? countedSince : from;
  const asked = (start: string) => ({
    kind: "quotation" as const,
    createdAt: { $gte: startOfDay(start), $lt: startOfDay(to, 1) },
  });
  const gemIds = gems.top.map(({ _id }) => _id);
  const [gemRecords, categoryRecords, quotesWhileCounting, quotesByGem] = await Promise.all([
    Gem.find({ _id: { $in: gemIds } }).select({ reference: 1, name: 1 }).lean(),
    Category.find({ _id: { $in: categories.top.map(({ _id }) => _id) } }).select({ name: 1 }).lean(),
    Enquiry.countDocuments(asked(counted)),
    Enquiry.aggregate<{ _id: unknown; count: number }>([
      { $match: { ...asked(from), "quote.gem": { $in: gemRecordIds(gemIds) } } },
      { $group: { _id: "$quote.gem", count: { $sum: 1 } } },
    ]),
  ]);
  const gemById = new Map(gemRecords.map((gem) => [String(gem._id), gem]));
  const categoryNames = new Map(categoryRecords.map(({ _id, name }) => [String(_id), name]));
  const quotes = new Map(quotesByGem.map(({ _id, count }) => [String(_id), count]));
  const inState = (state: EnquiryState) =>
    enquiries.states.quotation.find((item) => item.state === state)?.count ?? 0;
  const [won, lost] = [inState("won"), inState("lost")];
  return {
    source,
    countedSince,
    gemViews: gems.total,
    topGems: gems.top.flatMap(({ _id, count }) => {
      const gem = gemById.get(_id);
      if (!gem) return [];
      const { reference, name } = gem;
      return [{ id: _id, reference, name, views: count, quotations: quotes.get(_id) ?? 0 }];
    }),
    categoryViews: categories.total,
    topCategories: categories.top.map(({ _id, count }) => ({
      id: _id,
      name: categoryNames.get(_id) ?? null,
      views: count,
    })),
    ...enquiries,
    quotesWhileCounting,
    quotesPerHundredViews: perHundred(quotesWhileCounting, gems.total),
    won,
    lost,
    wonShare: perHundred(won, won + lost),
    speed,
  };
}

/** Aggregations do not turn text into IDs by themselves. */
const gemRecordIds = (ids: string[]) => ids.map((id) => new Types.ObjectId(id));

const during = (source: CountSource, kind: CountKind, from: string, to: string) => ({
  $match: { source, kind, day: { $gte: from, $lte: to } },
});

async function rank(source: CountSource, kind: CountKind, from: string, to: string) {
  const [found] = await DailyCount.aggregate<{
    top: { _id: string; count: number }[];
    all: { count: number }[];
  }>([
    during(source, kind, from, to),
    { $group: { _id: "$key", count: { $sum: "$count" } } },
    {
      $facet: {
        top: [{ $sort: { count: -1, _id: 1 } }, { $limit: TOP }],
        all: [{ $group: { _id: null, count: { $sum: "$count" } } }],
      },
    },
  ]);
  return { top: found.top, total: found.all[0]?.count ?? 0 };
}

async function readSpeed(source: CountSource, from: string, to: string) {
  const totals = await DailyCount.aggregate<{ _id: string; count: number }>([
    during(source, "vital", from, to),
    { $group: { _id: "$key", count: { $sum: "$count" } } },
  ]);
  const byKey = new Map(totals.map(({ _id, count }) => [_id, count]));
  return vitals.flatMap((vital) =>
    visitDevices.map((device) => {
      const count = (rating: Rating) => byKey.get(`${vital}:${device}:${rating}`) ?? 0;
      const counts = {
        good: count("good"),
        "needs-improvement": count("needs-improvement"),
        poor: count("poor"),
      };
      const readings = ratings.reduce((sum, rating) => sum + counts[rating], 0);
      return { vital, device, counts, readings };
    }),
  );
}

async function summariseEnquiries(from: string, to: string) {
  /** One when the wait was over `after` and no longer than `until`. */
  const waited = (after: number, until: number) => ({
    $sum: {
      $cond: [
        { $and: [{ $gt: ["$wait", after] }, { $lte: ["$wait", until] }] },
        1,
        0,
      ],
    },
  });
  const [found] = await Enquiry.aggregate<{
    states: { _id: { kind: EnquiryKind; state: EnquiryState }; count: number }[];
    countries: { _id: CountryCode; count: number }[];
    answers: (Omit<Answers, "later" | "unanswered"> & { _id: EnquiryKind; answered: number })[];
  }>([
    {
      $match: {
        kind: { $in: [...enquiryKinds] },
        createdAt: { $gte: startOfDay(from), $lt: startOfDay(to, 1) },
      },
    },
    // Null while no answer has been recorded.
    { $project: { kind: 1, state: 1, country: 1, wait: { $subtract: ["$firstContactAt", "$createdAt"] } } },
    {
      $facet: {
        states: [{ $group: { _id: { kind: "$kind", state: "$state" }, count: { $sum: 1 } } }],
        countries: [
          { $match: { kind: "quotation" } },
          { $group: { _id: "$country", count: { $sum: 1 } } },
          { $sort: { count: -1, _id: 1 } },
        ],
        answers: [
          {
            $group: {
              _id: "$kind",
              received: { $sum: 1 },
              answered: { $sum: { $cond: [{ $gt: ["$wait", null] }, 1, 0] } },
              withinDay: waited(-1, 24 * HOUR),
              withinThreeDays: waited(24 * HOUR, 72 * HOUR),
              median: { $median: { input: "$wait", method: "approximate" } },
            },
          },
        ],
      },
    },
  ]);
  const states = (kind: EnquiryKind) =>
    enquiryStates[kind].map((state) => ({
      state,
      count: found.states.find(({ _id }) => _id.kind === kind && _id.state === state)?.count ?? 0,
    }));
  const answers = (kind: EnquiryKind): Answers => {
    const group = found.answers.find(({ _id }) => _id === kind);
    const { received = 0, answered = 0, withinDay = 0, withinThreeDays = 0, median = null } = group ?? {};
    return {
      received,
      withinDay,
      withinThreeDays,
      later: answered - withinDay - withinThreeDays,
      unanswered: received - answered,
      median,
    };
  };
  return {
    states: { quotation: states("quotation"), contact: states("contact") },
    countries: found.countries
      .slice(0, TOP)
      .map(({ _id, count }) => ({ name: countryNames[_id] ?? "Not known", count })),
    otherCountries: found.countries.slice(TOP).reduce((sum, { count }) => sum + count, 0),
    answers: { quotation: answers("quotation"), contact: answers("contact") },
  };
}
