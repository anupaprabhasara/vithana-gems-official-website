import { readGemListQuery } from "@/lib/gem-list";
import { adminRoute } from "@/server/admin/route";
import { exportGems } from "@/server/admin/transfers";
import { formatIn, sendFile } from "@/server/spreadsheet/send";

/** Takes the filters of the gem list, and ?format=xlsx (default) or csv. */
export const GET = adminRoute(async (request) => {
  const query = readGemListQuery(Object.fromEntries(new URL(request.url).searchParams));
  return sendFile(await exportGems(query, formatIn(request)));
});
