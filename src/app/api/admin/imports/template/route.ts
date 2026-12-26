import { adminRoute } from "@/server/admin/route";
import { transferTemplate } from "@/server/admin/transfers";
import { formatIn, sendFile } from "@/server/spreadsheet/send";

/** ?format=xlsx (default) or csv. */
export const GET = adminRoute(async (request) => {
  return sendFile(await transferTemplate(formatIn(request)));
});
