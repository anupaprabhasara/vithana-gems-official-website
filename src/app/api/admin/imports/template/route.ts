import { requireAdmin } from "@/server/admin/access";
import { transferTemplate } from "@/server/admin/transfers";
import { formatIn, sendFile } from "@/server/spreadsheet/send";

/** ?format=xlsx (default) or csv. */
export async function GET(request: Request) {
  await requireAdmin();
  return sendFile(await transferTemplate(formatIn(request)));
}
