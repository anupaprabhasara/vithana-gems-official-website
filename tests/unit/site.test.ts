import { existsSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { startingContent } from "@/lib/content";
import {
  linkWorks,
  liveNavigation,
  plannedNavigation,
  siteLinks,
  sitePages,
} from "@/lib/site";

const site = path.resolve(import.meta.dirname, "../../src/app/(site)");

test("only pages with a route are offered to visitors", () => {
  for (const page of liveNavigation.pages) {
    const file = path.join(site, sitePages[page].href, "page.tsx");
    expect(existsSync(file), file).toBe(true);
  }
});

const { navigation } = startingContent;

test("links to unfinished pages are left out", () => {
  const links = siteLinks(navigation, { ...liveNavigation, pages: ["home", "about"] });
  expect(links.header).toEqual([{ href: "/about", label: "Our Story" }]);
  expect(links.menu.map(({ href }) => href)).toEqual(["/", "/about"]);
  expect(links.footer).toEqual([
    { title: "Vithana Gems", links: [{ href: "/about", label: "Our Story" }] },
  ]);
  const works = (href: string) => linkWorks(href, liveNavigation);
  expect(["/", "/gems?currency=LKR", "/gems/any-stone", "https://example.com"].every(works)).toBe(true);
  expect(["/faq", "/no-such-page", "/gemstones"].some(works)).toBe(false);
});

test("the finished footer reaches every page except home", () => {
  const { footer, menu } = siteLinks(navigation, plannedNavigation);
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
