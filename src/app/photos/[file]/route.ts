import { readPublicPhoto } from "@/server/photos";

/** Approved photographs. Resized versions are made from these by next/image. */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/photos/[file]">,
) {
  const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
  try {
    const photo = await readPublicPhoto((await params).file);
    if (!photo) return new Response("Photograph not found", { status: 404, headers });
    // A stream, because Vercel limits the size of a whole answer.
    return new Response(new Blob([new Uint8Array(photo)]).stream(), {
      headers: {
        ...headers,
        "Content-Type": "image/jpeg",
        // Short, so that a withdrawn photograph soon disappears everywhere.
        "Cache-Control": "public, max-age=300",
      },
    });
  } catch (error) {
    console.error("A photograph could not be read.", error);
    return new Response("Photograph unavailable", { status: 503, headers });
  }
}
