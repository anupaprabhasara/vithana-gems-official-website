import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/admin";
import { gemHref } from "@/lib/catalogue";
import { ownerPageAt, sitePages, type OwnerPage } from "@/lib/site";
import { readPublished } from "@/server/content";
import { locatePublicGem } from "@/server/gems";

export const config = {
  matcher: [
    "/admin/:path*",
    "/api/admin/:path*",
    // Page loads only. Links inside the site are answered by the page itself.
    { source: "/gems/:slug", missing: [{ type: "header", key: "rsc" }] },
    // Next.js reads this list without running it, so the pages are written out.
    {
      source:
        "/(about|buying-guide|authenticity|faq|testimonials|shipping-returns|privacy|terms)",
      missing: [{ type: "header", key: "rsc" }],
    },
  ],
};

export default async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith(`${sitePages.gems.href}/`)) return answerGem(request);
  const page = ownerPageAt(pathname);
  return page ? answerOwnerPage(request, page) : answerAdmin(request);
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
    return notFound(request);
  } catch (error) {
    // The page meets the same failure and offers another try.
    console.error("A gem address could not be checked.", error);
    return NextResponse.next();
  }
}

/** A page that the owner has not published, or has withdrawn, does not exist. */
async function answerOwnerPage(request: NextRequest, page: OwnerPage) {
  try {
    return (await readPublished(page)) ? NextResponse.next() : notFound(request);
  } catch (error) {
    console.error("A page address could not be checked.", error);
    return NextResponse.next();
  }
}

/** No route has this address, so the ordinary "not found" page answers. */
function notFound(request: NextRequest) {
  const url = request.nextUrl.clone();
  url.pathname = "/gems/not/listed";
  return NextResponse.rewrite(url);
}

/**
 * Keeps admin answers out of caches and search engines. It does not decide
 * access: that is done beside the data, in src/server/admin/access.ts. A request
 * for data without any session only gets a plain refusal here, not an error.
 */
function answerAdmin(request: NextRequest) {
  const refused =
    request.nextUrl.pathname.startsWith("/api/") && !request.cookies.has(SESSION_COOKIE);
  const response = refused
    ? new NextResponse("Please sign in", { status: 401 })
    : NextResponse.next();
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}
