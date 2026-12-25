import "server-only";
import { z } from "zod";
import { SESSION_COOKIE } from "@/lib/admin";
import { referenceSchema, slugSchema } from "@/lib/gem-input";
import { ratings, vitals, type Measurement, type VisitDevice } from "@/lib/measure";
import { publicHosts } from "@/lib/site";
import { sriLankanDay } from "@/lib/time";
import { connectDatabase } from "./database";
import { usesLocalDatabase } from "./env";
import { Category } from "./models/category";
import { DailyCount, type CountKind, type CountSource } from "./models/daily-count";
import { Gem } from "./models/gem";
import { senderAddress } from "./rate-limit";

/** Nothing else is accepted, so nothing about a person can reach the totals. */
const measurementSchema: z.ZodType<Measurement> = z.union([
  z.strictObject({ gem: referenceSchema }),
  z.strictObject({ category: slugSchema }),
  z.strictObject({ vital: z.enum(vitals), rating: z.enum(ratings) }),
]);

type Asked = { headers: Pick<Headers, "get"> };

/** Previews, development and tests keep totals of their own. */
export function countSource(request: Asked): CountSource {
  const host = (request.headers.get("host") ?? "").toLowerCase();
  const live =
    process.env.NODE_ENV === "production" && !usesLocalDatabase() && publicHosts.includes(host);
  return live ? "live" : "test";
}

const automatic =
  /bot|crawl|spider|slurp|preview|headless|lighthouse|pagespeed|gtmetrix|pingdom|monitor/i;

/** False for the administrator, for programs, and for visitors who asked not to be tracked. */
export function mayCount({ headers }: Asked): boolean {
  const agent = headers.get("user-agent") ?? "";
  return (
    agent !== "" &&
    !automatic.test(agent) &&
    headers.get("sec-gpc") !== "1" &&
    headers.get("dnt") !== "1" &&
    !(headers.get("cookie") ?? "").includes(`${SESSION_COOKIE}=`) &&
    withinHour(senderAddress({ headers }))
  );
}

export const visitDevice = ({ headers }: Asked): VisitDevice =>
  /Mobi|Android/i.test(headers.get("user-agent") ?? "") ? "mobile" : "desktop";

/** Enough for a keen visitor, or for several behind one address. */
const HOURLY_LIMIT = 600;
const recent = { hour: 0, senders: new Map<string, number>() };

/**
 * Keeps one sender from swelling the totals. The addresses stay in the memory of
 * this server for at most an hour and are never stored, not even as a hash.
 */
function withinHour(sender: string): boolean {
  const hour = Math.floor(Date.now() / 3_600_000);
  if (recent.hour !== hour || recent.senders.size > 10_000) {
    recent.hour = hour;
    recent.senders.clear();
  }
  const count = (recent.senders.get(sender) ?? 0) + 1;
  recent.senders.set(sender, count);
  return count <= HOURLY_LIMIT;
}

/** Adds one to a total of the day. False when the input is not a measurement. */
export async function recordMeasurement(
  input: unknown,
  source: CountSource,
  device: VisitDevice,
  at = new Date(),
): Promise<boolean> {
  const { data } = measurementSchema.safeParse(input);
  if (!data) return false;
  if ("vital" in data) {
    await add(source, "vital", `${data.vital}:${device}:${data.rating}`, at);
    return true;
  }
  await connectDatabase();
  // Only what visitors can open is counted. The answer does not say which that is.
  const [kind, found] =
    "gem" in data
      ? (["gem", await Gem.exists({ reference: data.gem, publication: "published" })] as const)
      : (["category", await Category.exists({ slug: data.category, active: true })] as const);
  if (found) await add(source, kind, String(found._id), at);
  return true;
}

async function add(source: CountSource, kind: CountKind, key: string, at: Date) {
  await connectDatabase();
  const day = sriLankanDay(at);
  const count = () =>
    DailyCount.updateOne(
      { _id: `${source}:${day}:${kind}:${key}` },
      { $inc: { count: 1 }, $setOnInsert: { source, day, kind, key } },
      { upsert: true },
    );
  await count().catch((error: { code?: number }) => {
    // Two first views at the same moment: the second one finds the record.
    if (error.code === 11000) return count();
    throw error;
  });
}
