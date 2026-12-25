import { requireAdmin } from "@/server/admin/access";
import { openLocalUpload } from "@/server/admin/media";
import { localStorage } from "@/server/media/local-storage";

/** Takes the place of the storage provider during development. */
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await requireAdmin();
  const { id } = await params;
  const upload = await openLocalUpload(id);
  // Like the provider, it never replaces a file that has already arrived.
  if (!upload || (await localStorage.size(upload.key)) !== null) {
    return new Response("This upload is not open", { status: 409 });
  }
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of request.body ?? []) {
    size += chunk.length;
    if (size > upload.size) return new Response("File too large", { status: 413 });
    chunks.push(chunk);
  }
  if (request.headers.get("content-type") !== upload.contentType) {
    return new Response("Unexpected file type", { status: 415 });
  }
  await localStorage.write(upload.key, Buffer.concat(chunks), upload.contentType);
  return new Response(null, { status: 204 });
}
