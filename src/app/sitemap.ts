import type { MetadataRoute } from "next";
import { io } from "next/cache";
import { categoryHref, gemHref } from "@/lib/catalogue";
import { absoluteUrl, savedPages, sitePages, type SitePage } from "@/lib/site";
import { openPages } from "@/server/content";
import { findPublishedSlugs, listPublicCategories } from "@/server/gems";

const personal: readonly SitePage[] = savedPages;

/**
 * Read for each request, so it always matches what visitors can open. When the
 * database is away it fails, which search engines take as "try again later". It
 * gives no dates: a gem's record also changes when somebody asks for a quotation.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await io();
  const [slugs, categories, open] = await Promise.all([
    findPublishedSlugs(),
    listPublicCategories(),
    openPages(),
  ]);
  return [
    ...open.filter((page) => !personal.includes(page)).map((page) => sitePages[page].href),
    ...categories.map(({ slug }) => categoryHref(slug)),
    ...slugs.map(gemHref),
  ].map((href) => ({ url: absoluteUrl(href) }));
}
