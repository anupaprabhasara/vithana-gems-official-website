import { clerkMiddleware } from "@clerk/nextjs/server";
import {
  NextResponse,
  type NextFetchEvent,
  type NextRequest,
} from "next/server";
import { gemHref } from "@/lib/catalogue";
import { sitePages } from "@/lib/site";
import { configuredAdminId } from "@/server/env";
import { locatePublicGem } from "@/server/gems";

export const config = {
  matcher: [
    "/admin/:path*",
    "/api/admin/:path*",
    // Page loads only. Links inside the site are answered by the page itself.
    { source: "/gems/:slug", missing: [{ type: "header", key: "rsc" }] },
  ],
};

export default async function proxy(
  request: NextRequest,
  event: NextFetchEvent,
) {
  return request.nextUrl.pathname.startsWith(`${sitePages.gems.href}/`)
    ? answerGem(request)
    : readAdminSession(request, event);
}

/**
 * Next.js sends the frame of a page with status 200 before the page has looked
 * anything up. A missing or renamed listing must therefore be answered here.
 */
async function answerGem(request: NextRequest) {
  const url = request.nextUrl.clone();
  const slug = url.pathname.slice(gemHref("").length);
  try {
    const found = await locatePublicGem(slug);
    if (found?.kind === "gem") return NextResponse.next();
    if (found) {
      url.pathname = gemHref(found.slug);
      return NextResponse.redirect(url, 308);
    }
    // No route has this address, so the ordinary "not found" page answers.
    url.pathname = "/gems/not/listed";
    return NextResponse.rewrite(url);
  } catch (error) {
    // The page meets the same failure and offers another try.
    console.error("A gem address could not be checked.", error);
    return NextResponse.next();
  }
}

const withSession = clerkMiddleware(
  () => NextResponse.next(),
  (request) => ({
    signInUrl: "/admin/sign-in",
    // Refuses a session issued to another site on a neighbouring subdomain.
    authorizedParties: [ownOrigin(request)],
  }),
);

/**
 * Reads the administrator's session for the guard in src/server/admin/access.ts.
 * It does not decide access itself. The storefront never passes through here.
 */
async function readAdminSession(request: NextRequest, event: NextFetchEvent) {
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
