import { objectIdSchema } from "@/lib/gem-input";
import { connectDatabase } from "@/server/database";
import { blobTokens } from "@/server/env";
import { readCompletion } from "@/server/media/blob-storage";
import { completeUpload } from "@/server/media/complete";
import { Asset } from "@/server/models/asset";

export const maxDuration = 60;

const MAX_MESSAGE = 16_384;
const answer = (status: number) => new Response(null, { status });

/** Vercel Blob reports a finished upload here. The signature is the only key. */
export async function POST(request: Request) {
  const tokens = blobTokens();
  if (!tokens) return answer(404);
  const text = await request.text();
  if (text.length > MAX_MESSAGE) return answer(413);
  const completion = await readCompletion(request, text, tokens.private);
  if (!completion || !objectIdSchema.safeParse(completion.id).success) {
    return answer(400);
  }
  try {
    await connectDatabase();
    // The message must be about the one file that this record allowed.
    const known = await Asset.exists({
      _id: completion.id,
      storageKey: completion.pathname,
    });
    if (!known) return answer(400);
    await completeUpload(completion.id);
    return answer(204);
  } catch (error) {
    console.error("An upload could not be checked.", error);
    // Vercel Blob sends the message again after a 500, but not after a 400.
    return answer(500);
  }
}
