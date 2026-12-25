import "server-only";
import { refusalStatus, type EnquiryAnswer, type Refusal } from "@/lib/enquiry";
import { senderAddress } from "./rate-limit";

/** Fits the longest message in any script, and little more. */
const MAX_BYTES = 16_384;

/** Everything the two public forms share, before and after their own rules. */
export async function answerEnquiry(
  request: Request,
  handle: (input: unknown, address: string) => Promise<EnquiryAnswer>,
): Promise<Response> {
  if (!fromThisSite(request)) {
    return refuse("wrong-origin", "Please use the form on this site.");
  }
  // Other sites cannot send this type without asking first.
  if (!/^application\/json\b/i.test(request.headers.get("content-type") ?? "")) {
    return refuse("wrong-type", "Please use the form on this site.");
  }
  const input = await readJson(request);
  if (input === "too-large") return refuse("too-large", "This request is too long.");
  try {
    return reply(await handle(input, senderAddress(request)));
  } catch (error) {
    // Database errors can quote what was being saved, so only their kind is logged.
    const { name, code } = error as { name?: string; code?: unknown };
    console.error("An enquiry could not be saved.", { name, code });
    return refuse("failed", "We could not confirm that this was saved.");
  }
}

function reply(answer: EnquiryAnswer): Response {
  const headers = new Headers({ "Cache-Control": "no-store" });
  if (!answer.ok && answer.code === "too-many") headers.set("Retry-After", "3600");
  return Response.json(answer, {
    status: answer.ok ? 200 : refusalStatus[answer.code],
    headers,
  });
}

const refuse = (code: Refusal["code"], message: string) =>
  reply({ ok: false, code, message });

/** Browsers always name the sending page's origin in a POST, and pages cannot change it. */
export function fromThisSite(request: Request): boolean {
  const origin = request.headers.get("origin") ?? "";
  return URL.canParse(origin) && new URL(origin).host === request.headers.get("host");
}

/** Stops reading as soon as the limit is passed. Undefined is never valid input. */
export async function readJson(request: Request): Promise<unknown> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  if (request.body) {
    for await (const chunk of request.body as unknown as AsyncIterable<Uint8Array>) {
      size += chunk.length;
      if (size > MAX_BYTES) return "too-large";
      chunks.push(chunk);
    }
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return undefined;
  }
}
