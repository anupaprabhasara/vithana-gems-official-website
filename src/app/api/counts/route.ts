import { fromThisSite, readJson } from "@/server/enquiry-request";
import { logFailure } from "@/server/log";
import { countSource, mayCount, recordMeasurement, visitDevice } from "@/server/measure";

const answer = (status: number) =>
  new Response(null, { status, headers: { "Cache-Control": "no-store" } });

/** Adds to the daily totals behind /admin/reports. Keeps nothing about the sender. */
export async function POST(request: Request) {
  if (!fromThisSite(request)) return answer(403);
  if (!mayCount(request)) return answer(204);
  const input = await readJson(request);
  try {
    const known = await recordMeasurement(input, countSource(request), visitDevice(request));
    return answer(known ? 204 : 400);
  } catch (error) {
    logFailure("A view could not be counted.", error);
    return answer(503);
  }
}
