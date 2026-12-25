import { readLocalPublic } from "@/server/media/local-storage";

/** Approved photographs kept on this computer. Exists only in development. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ key: string[] }> },
) {
  const { key } = await params;
  const file = await readLocalPublic(key.join("/")).catch(() => null);
  if (!file) return new Response("File not found", { status: 404 });
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
