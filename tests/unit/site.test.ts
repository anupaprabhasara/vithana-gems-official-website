import { existsSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { config } from "@/proxy";
import { startingContent } from "@/lib/content";
import {
  linkWorks,
  ownerPageAt,
  ownerPages,
  relatedPages,
  siteLinks,
  sitePages,
  standardPages,
  type SitePage,
} from "@/lib/site";

const site = path.resolve(import.meta.dirname, "../../src/app/(site)");

const allPages = Object.keys(sitePages) as SitePage[];

test("only pages with a route are offered to visitors", () => {
  for (const page of allPages) {
    const file = path.join(site, sitePages[page].href, "page.tsx");
    expect(existsSync(file), file).toBe(true);
  }
});

const { navigation } = startingContent;

test("the proxy answers for exactly the owner's pages", () => {
  const sources = config.matcher.map((entry) => (typeof entry === "string" ? entry : entry.source));
  const listed = sources.find((source) => source.startsWith("/("))!;
  expect(listed.slice(2, -1).split("|").map((name) => `/${name}`)).toEqual(
    ownerPages.map((page) => sitePages[page].href),
  );
  expect(ownerPageAt("/faq")).toBe("faq");
  expect(ownerPageAt("/contact")).toBeNull();
  expect(new Set([...standardPages, ...ownerPages])).toEqual(new Set(allPages));
  for (const page of ownerPages) expect(relatedPages[page]).not.toContain(page);
});

test("links to unfinished pages are left out", () => {
  const links = siteLinks(navigation, ["home", "about"]);
  expect(links.header).toEqual([{ href: "/about", label: "Our Story" }]);
  expect(links.menu.map(({ href }) => href)).toEqual(["/", "/about"]);
  expect(links.footer).toEqual([
    { title: "Vithana Gems", links: [{ href: "/about", label: "Our Story" }] },
  ]);
  const works = (href: string) => linkWorks(href, standardPages);
  expect(["/", "/gems?currency=LKR", "/gems/any-stone", "https://example.com"].every(works)).toBe(true);
  expect(["/faq", "/no-such-page", "/gemstones"].some(works)).toBe(false);
});

test("the finished footer reaches every page except home", () => {
  const { footer, menu } = siteLinks(navigation, allPages);
  const linked = footer.flatMap(({ links }) => links);
  const { home, ...others } = sitePages;
  expect(linked).not.toContainEqual(home);
  expect(new Set(linked)).toEqual(new Set(Object.values(others)));
  expect(menu.map(({ href }) => href)).toEqual([
    "/",
    "/gems",
    "/about",
    "/buying-guide",
    "/authenticity",
    "/contact",
    "/wishlist",
    "/compare",
    "/faq",
    "/testimonials",
  ]);
});
