import { requireAdmin } from "@/server/admin/access";
import { countInbox } from "@/server/admin/inbox";

/** How many requests are new. The admin navigation asks on every page. */
export async function GET() {
  await requireAdmin();
  const { quotation, contact } = await countInbox();
  return Response.json(
    { count: quotation.new + contact.new },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
