import { countInbox } from "@/server/admin/inbox";
import { adminRoute } from "@/server/admin/route";

/** How many requests are new. The admin navigation asks on every page. */
export const GET = adminRoute(async () => {
  const { quotation, contact } = await countInbox();
  return Response.json(
    { count: quotation.new + contact.new },
    { headers: { "Cache-Control": "private, no-store" } },
  );
});
