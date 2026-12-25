import "server-only";
import { createHash } from "node:crypto";
import { isIPv6 } from "node:net";
import { connectDatabase } from "./database";
import { RateCount } from "./models/rate-count";

const PERIOD = 60 * 60 * 1000;

/**
 * Counts one more attempt this hour and says whether it is within the limit.
 * The count is in the database, because every server instance must share it.
 * The sender is stored only as a hash, and for at most an hour or so.
 */
export async function withinHourlyLimit(sender: string, limit: number): Promise<boolean> {
  await connectDatabase();
  const period = Math.floor(Date.now() / PERIOD);
  const _id = createHash("sha256").update(`${period}:${sender}`).digest("hex");
  const count = () =>
    RateCount.findOneAndUpdate(
      { _id },
      {
        $inc: { count: 1 },
        $setOnInsert: { expiresAt: new Date((period + 1) * PERIOD) },
      },
      { upsert: true, returnDocument: "after" },
    ).lean();
  const record = await count().catch((error: { code?: number }) => {
    // Two first attempts at the same moment: the second one finds the record.
    if (error.code === 11000) return count();
    throw error;
  });
  return record !== null && record.count <= limit;
}

/**
 * The visitor's network address, as the host reports it. Behind a host that
 * passes on what visitors claim, it can be made up, so no limit relies on it alone.
 */
export function senderAddress(request: { headers: Pick<Headers, "get"> }): string {
  const address = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
  if (!isIPv6(address) || address.includes(".")) return address || "unknown";
  // One household or phone usually holds a whole /64 of IPv6 addresses.
  const [start, end] = address.split("::");
  const head = start ? start.split(":") : [];
  const tail = end ? end.split(":") : [];
  const zeros = end === undefined ? 0 : 8 - head.length - tail.length;
  return [...head, ...Array<string>(zeros).fill("0"), ...tail]
    .slice(0, 4)
    .map((group) => parseInt(group, 16).toString(16))
    .join(":");
}
