import { NextResponse, type NextRequest } from "next/server";
import { gemHref } from "@/lib/catalogue";
import { sitePages } from "@/lib/site";
import { locatePublicGem } from "@/server/gems";

export const config = {
  matcher: [
    "/admin/:path*",
    "/api/admin/:path*",
    // Page loads only. Links inside the site are answered by the page itself.
    { source: "/gems/:slug", missing: [{ type: "header", key: "rsc" }] },
  ],
};

export default async function proxy(request: NextRequest) {
  return request.nextUrl.pathname.startsWith(`${sitePages.gems.href}/`)
    ? answerGem(request)
    : markPrivate();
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

/**
 * Keeps admin answers out of caches and search engines. It does not decide
 * access: that is done beside the data, in src/server/admin/access.ts.
 */
function markPrivate() {
  const response = NextResponse.next();
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}
