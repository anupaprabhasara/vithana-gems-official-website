import { UPLOAD_PART } from "@/lib/media";
import { openUpload } from "@/server/admin/media";
import { adminRoute } from "@/server/admin/route";
import { usesLocalDatabase } from "@/server/env";
import { writePart } from "@/server/media/database-files";

const answer = (status: number, text: string | null = null) => new Response(text, { status });

/**
 * Receives one piece (?part=0, 1, …) of the one file that this record allows.
 * Only for a database on this computer; otherwise files go to Vercel Blob.
 */
export const PUT = adminRoute(async (request, { params }: RouteContext<"/api/admin/media/[id]/upload">) => {
  if (!usesLocalDatabase()) return answer(404);
  const upload = await openUpload((await params).id);
  if (!upload) return answer(409, "This upload is not open");
  const part = Number(new URL(request.url).searchParams.get("part") || NaN);
  const expected = Math.min(UPLOAD_PART, upload.size - part * UPLOAD_PART);
  if (!Number.isInteger(part) || part < 0 || expected <= 0) return answer(400, "Unknown part");

  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of (request.body ?? []) as AsyncIterable<Uint8Array>) {
    size += chunk.length;
    if (size > expected) return answer(413, "Part too large");
    chunks.push(chunk);
  }
  if (size !== expected) return answer(400, "Part incomplete");
  await writePart(upload.key, part, Buffer.concat(chunks));
  return answer(204);
});
