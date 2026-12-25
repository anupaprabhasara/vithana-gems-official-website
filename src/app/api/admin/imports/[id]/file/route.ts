import { requireAdmin } from "@/server/admin/access";
import { readTransfer } from "@/server/admin/transfers";
import { formatIn, sendFile } from "@/server/spreadsheet/send";

/** ?content=original, or snapshot (default) with ?format=xlsx or csv. */
export async function GET(
  request: Request,
  { params }: RouteContext<"/api/admin/imports/[id]/file">,
) {
  await requireAdmin();
  const { id } = await params;
  const original = new URL(request.url).searchParams.get("content") === "original";
  return sendFile(await readTransfer(id, original ? "original" : "snapshot", formatIn(request)));
}
