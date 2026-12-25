import { readAssetFile } from "@/server/admin/media";
import { adminRoute } from "@/server/admin/route";
import { thumbnail } from "@/server/media/inspect";

/** ?view=thumb (default), full, or original as a download. */
export const GET = adminRoute(async (request, { params }: RouteContext<"/api/admin/media/[id]/file">) => {
  const { id } = await params;
  const view = new URL(request.url).searchParams.get("view") ?? "thumb";
  const original = view === "original";
  const file = await readAssetFile(id, original ? "original" : "clean");
  if (!file) return new Response("File not found", { status: 404 });
  const body = view === "thumb" ? await thumbnail(file.body) : file.body;
  // Sent as a stream, because hosts may limit the size of a whole answer.
  return new Response(new Blob([new Uint8Array(body)]).stream(), {
    headers: {
      "Content-Type": file.contentType,
      "X-Content-Type-Options": "nosniff",
      // An original is untrusted, so the browser must not open it in place.
      "Content-Disposition": original
        ? `attachment; filename="${id}.${file.extension}"`
        : "inline",
    },
  });
});
