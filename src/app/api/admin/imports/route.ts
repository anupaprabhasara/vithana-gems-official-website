import { MAX_TRANSFER_BYTES } from "@/lib/transfer";
import { requireAdmin } from "@/server/admin/access";
import { createImport } from "@/server/admin/transfers";
import { InventoryError } from "@/server/operations";

/** Seconds. Checking a thousand lines takes a while. */
export const maxDuration = 60;

export type UploadAnswer = { ok: true; id: string } | { ok: false; message: string };
const answer = (status: number, body: UploadAnswer) => Response.json(body, { status });

/** Receives one spreadsheet (?name=…) as the whole body and answers with its review. */
export async function POST(request: Request) {
  await requireAdmin();
  // Other sites cannot send this type without asking first.
  if (request.headers.get("content-type") !== "application/octet-stream") {
    return answer(415, { ok: false, message: "Please use the form on this site." });
  }
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of (request.body ?? []) as AsyncIterable<Uint8Array>) {
    size += chunk.length;
    if (size > MAX_TRANSFER_BYTES) {
      return answer(413, { ok: false, message: "The file is larger than 3 MB. Split it." });
    }
    chunks.push(chunk);
  }
  try {
    const name = new URL(request.url).searchParams.get("name") ?? "";
    return answer(200, { ok: true, id: await createImport(Buffer.concat(chunks), name) });
  } catch (error) {
    if (error instanceof InventoryError) return answer(422, { ok: false, message: error.message });
    // The file may be quoted in an error, so only its kind is logged.
    const { name, code } = error as { name?: string; code?: unknown };
    console.error("A spreadsheet could not be checked.", { name, code });
    return answer(500, { ok: false, message: "The file could not be checked. Please try again." });
  }
}
