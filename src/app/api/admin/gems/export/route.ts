import { readGemListQuery } from "@/lib/gem-list";
import { requireAdmin } from "@/server/admin/access";
import { exportGems } from "@/server/admin/transfers";
import { formatIn, sendFile } from "@/server/spreadsheet/send";

/** Takes the filters of the gem list, and ?format=xlsx (default) or csv. */
export async function GET(request: Request) {
  await requireAdmin();
  const query = readGemListQuery(Object.fromEntries(new URL(request.url).searchParams));
  return sendFile(await exportGems(query, formatIn(request)));
}
