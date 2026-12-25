import { clerkMiddleware } from "@clerk/nextjs/server";
import {
  NextResponse,
  type NextFetchEvent,
  type NextRequest,
} from "next/server";
import { configuredAdminId } from "@/server/env";

// Reads the administrator's session for the guard in src/server/admin/access.ts.
// It does not decide access itself. The storefront never passes through here.
export const config = { matcher: ["/admin/:path*", "/api/admin/:path*"] };

const withSession = clerkMiddleware(
  () => NextResponse.next(),
  (request) => ({
    signInUrl: "/admin/sign-in",
    // Refuses a session issued to another site on a neighbouring subdomain.
    authorizedParties: [ownOrigin(request)],
  }),
);

export default async function proxy(
  request: NextRequest,
  event: NextFetchEvent,
) {
  const response =
    (configuredAdminId() && (await withSession(request, event))) ||
    NextResponse.next();
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

/** `nextUrl` rewrites loopback addresses, so the Host header is used. */
function ownOrigin(request: NextRequest) {
  const protocol =
    request.headers.get("x-forwarded-proto")?.split(",")[0] ??
    request.nextUrl.protocol.replace(":", "");
  return `${protocol}://${request.headers.get("host")}`;
}
