import { existsSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import {
  footerGroups,
  headerPages,
  linkable,
  liveNavigation,
  plannedNavigation,
  savedPages,
  sitePages,
} from "@/lib/site";

const site = path.resolve(import.meta.dirname, "../../src/app/(site)");

test("only pages with a route are offered to visitors", () => {
  for (const page of liveNavigation.pages) {
    const file = path.join(site, sitePages[page].href, "page.tsx");
    expect(existsSync(file), file).toBe(true);
  }
});

test("links to unfinished pages are left out", () => {
  const navigation = { ...liveNavigation, pages: ["home", "about"] as const };
  expect(linkable(headerPages, navigation)).toEqual([
    { href: "/about", label: "Our Story" },
  ]);
  expect(linkable(savedPages, navigation)).toEqual([]);
});

test("the finished footer reaches every page except home", () => {
  const linked = footerGroups.flatMap(({ pages }) =>
    linkable(pages, plannedNavigation),
  );
  const { home, ...others } = sitePages;
  expect(linked).not.toContainEqual(home);
  expect(new Set(linked)).toEqual(new Set(Object.values(others)));
});
