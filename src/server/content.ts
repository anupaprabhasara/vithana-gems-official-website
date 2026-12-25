import "server-only";
import type { Metadata } from "next";
import { io } from "next/cache";
import { cache } from "react";
import {
  contentLinks,
  contentPhotos,
  contentSchemas,
  isSuggestion,
  startingContent,
  type AnyContent,
  type ContentKey,
  type ContentValues,
  type PageKey,
} from "@/lib/content";
import type { PublicGem } from "@/lib/gem";
import { pageMetadata } from "@/lib/seo";
import {
  linkedGem,
  linkWorks,
  ownerPages,
  standardPages,
  siteLinks,
  sitePages,
  type OwnerPage,
  type SiteNavigation,
  type SitePage,
} from "@/lib/site";
import { sriLankanDay } from "@/lib/time";
import { connectDatabase } from "./database";
import {
  findFeaturedGems,
  findListedSlugs,
  findNewestGems,
  listPublicCategories,
  type PublicCategory,
} from "./gems";
import { Asset } from "./models/asset";
import { Content } from "./models/content";
import {
  toPublicBanners,
  toPublicBrand,
  toPublicPage,
  type LinkCheck,
  type PublicPage,
  type PublicPhotos,
} from "./public-content";

/** What the owner has published, or null. A draft is never returned. */
export async function readPublished<K extends ContentKey>(
  key: K,
): Promise<ContentValues[K] | null> {
  await connectDatabase();
  const record = await Content.findById(key).select({ published: 1 }).lean();
  if (!record?.published) return null;
  const checked = contentSchemas[key].safeParse(record.published);
  if (checked.success) return checked.data as ContentValues[K];
  console.error(`The published content "${key}" is not valid.`);
  return null;
}

export type MissingItem = { key: ContentKey; text: string };

/** Without these, a visitor cannot judge the shop or reach it. */
const essentialPages = [
  "about",
  "buyingGuide",
  "authenticity",
  "faq",
  "shippingReturns",
  "privacy",
  "terms",
] as const satisfies ContentKey[];

/** What the owner still has to publish before the site can open. */
export async function findMissingContent(): Promise<MissingItem[]> {
  const [pages, brand, home] = await Promise.all([
    Promise.all(essentialPages.map(async (key) => ({ key, page: await readPublished(key) }))),
    readPublished("brand"),
    readPublished("home"),
  ]);
  const missing: MissingItem[] = pages.flatMap(({ key, page }) => {
    if (!page) return [{ key, text: "The page is not published." }];
    return isSuggestion(key, page)
      ? [{ key, text: "The published text is still the suggested draft." }]
      : [];
  });
  if (!brand || !(brand.email || brand.phone || brand.whatsapp)) {
    missing.push({ key: "brand", text: "No email address, phone or WhatsApp number is published." });
  }
  if (!home?.blocks.some(({ type }) => type === "photo")) {
    missing.push({ key: "home", text: "The home page has no photograph of your own." });
  }
  return missing;
}

/**
 * The pages that visitors can open now. When this cannot be read, only the
 * standard ones are offered, so that no link leads nowhere.
 */
export const openPages = cache(async (): Promise<SitePage[]> => {
  await io();
  try {
    await connectDatabase();
    const published = await Content.find({
      _id: { $in: ownerPages },
      published: { $ne: null },
    })
      .select({ _id: 1 })
      .lean();
    const keys = new Set<string>(published.map(({ _id }) => _id));
    return [...standardPages, ...ownerPages.filter((page) => keys.has(page))];
  } catch (error) {
    console.error("The published pages could not be read.", error);
    return standardPages;
  }
});

/** The standard version stands in until the owner publishes, and in an outage. */
const publishedOrStandard = async <K extends ContentKey>(key: K): Promise<ContentValues[K]> => {
  // Content is read for a real request, never ahead of one.
  await io();
  try {
    return (await readPublished(key)) ?? startingContent[key];
  } catch (error) {
    console.error("The site content could not be read.", error);
    return startingContent[key];
  }
};

/** Approved photographs only, by their id. */
export async function loadContentPhotos(values: AnyContent): Promise<PublicPhotos> {
  const ids = contentPhotos(values).map(({ id }) => id);
  if (ids.length === 0) return new Map();
  await connectDatabase();
  const photos = await Asset.find({
    _id: { $in: ids },
    kind: "photo",
    state: "approved",
    publicKey: { $ne: null },
  }).lean();
  return new Map(
    photos.map(({ _id, publicKey, alt, width, height }) => [
      String(_id),
      { url: `/photos/${publicKey}.jpg`, alt: alt ?? "", width, height },
    ]),
  );
}

/** A link must lead to a page that works, and to a stone that is still listed. */
export async function loadLinkCheck(values: AnyContent): Promise<LinkCheck> {
  const slugs = contentLinks(values)
    .map(linkedGem)
    .filter((slug) => slug !== null);
  const listed = slugs.length ? await findListedSlugs(slugs) : new Set<string>();
  const open = await openPages();
  return (href) => {
    const slug = linkedGem(href);
    return linkWorks(href, open) && (slug === null || listed.has(slug));
  };
}

/** For the pages that always exist. One read serves a page and its metadata. */
export const getStandardPage = cache(
  async (key: "home" | "gems" | "contact"): Promise<PublicPage> => {
    const values = await publishedOrStandard(key);
    return toPublicPage(values, await loadContentPhotos(values), await loadLinkCheck(values));
  },
);

/** One of the owner's pages, or null while it is not published. */
export const getOwnerPage = cache(async (key: OwnerPage) => {
  await io();
  const values = await readPublished(key);
  if (!values) return null;
  const [photos, works, record] = await Promise.all([
    loadContentPhotos(values),
    loadLinkCheck(values),
    Content.findById(key).select({ publishedAt: 1 }).lean(),
  ]);
  return {
    page: toPublicPage(values, photos, works),
    /** A day in Sri Lanka, such as "2026-12-31". */
    publishedOn: record?.publishedAt ? sriLankanDay(record.publishedAt) : null,
  };
});

export async function getBanners() {
  const values = await publishedOrStandard("banners");
  return toPublicBanners(values, await loadContentPhotos(values), await loadLinkCheck(values));
}

/** The owner's chosen stones, or those ticked as featured until a list is published. */
export async function getFeatured() {
  const chosen = await readPublished("featured");
  return findFeaturedGems(chosen?.references ?? null);
}

/** Pages that explain a purchase, once they are published. */
export async function getGuides() {
  const keys = ["buyingGuide", "authenticity"] as const;
  const pages = await Promise.all(
    keys.map(async (key) => ({ key, page: await readPublished(key) })),
  );
  return pages.flatMap(({ key, page }) =>
    page ? [{ href: sitePages[key].href, title: page.title, text: page.seoDescription }] : [],
  );
}

/** The first testimonial on show, with the permissions checked again. */
export async function getTestimonial() {
  const values = await readPublished("testimonials");
  if (!values) return null;
  return toPublicPage(values, new Map(), () => false).testimonials[0] ?? null;
}

const NEWEST = 4;

export type HomeContent = {
  page: PublicPage;
  banners: Awaited<ReturnType<typeof getBanners>>;
  /** Stands beside the headline until the owner's page has a photograph. */
  lead: PublicGem | null;
  featured: PublicGem[];
  newest: PublicGem[];
  categories: PublicCategory[];
  guides: Awaited<ReturnType<typeof getGuides>>;
  /** The owner's story has a page of its own to go on to. */
  hasAbout: boolean;
  testimonial: Awaited<ReturnType<typeof getTestimonial>>;
};

/** The whole home page. No stone appears in it twice. */
export async function getHome(): Promise<HomeContent> {
  // Outside `orElse`, because Next.js stops the page here ahead of a request.
  await io();
  /** The home page is complete without any of these, also in an outage. */
  const orElse = <T>(work: Promise<T>, otherwise: T) =>
    work.catch((error: unknown) => {
      console.error("A part of the home page could not be read.", error);
      return otherwise;
    });
  const [page, banners, chosen, latest, categories, guides, testimonial, open] = await Promise.all([
    getStandardPage("home"),
    orElse(getBanners(), []),
    orElse(getFeatured(), []),
    // Enough to fill the list when the lead and every featured stone are among them.
    orElse(findNewestGems(NEWEST + 13), []),
    orElse(listPublicCategories(), []),
    orElse(getGuides(), []),
    orElse(getTestimonial(), null),
    openPages(),
  ]);
  const ownPhoto = page.blocks.some(({ type }) => type === "photo");
  const lead = ownPhoto
    ? null
    : ([...chosen, ...latest].find(({ cover }) => cover !== null) ?? null);
  const featured = chosen.filter(({ reference }) => reference !== lead?.reference);
  const shown = new Set([lead, ...featured].map((gem) => gem?.reference));
  const newest = latest.filter(({ reference }) => !shown.has(reference)).slice(0, NEWEST);
  const hasAbout = open.includes("about");
  return { page, banners, lead, featured, newest, categories, guides, hasAbout, testimonial };
}

/** What visitors may know about the business and how to reach it. */
export const getBrand = cache(async () => toPublicBrand(await publishedOrStandard("brand")));

/** Header, menu and footer. The header and the footer share one read. */
export const getShellContent = cache(async (navigation: SiteNavigation) => {
  const [links, brand, open] = await Promise.all([
    publishedOrStandard("navigation"),
    getBrand(),
    navigation.pages === "published" ? openPages() : navigation.pages,
  ]);
  return { links: siteLinks(links, open), brand };
});

export function toMetadata(key: PageKey, page: PublicPage): Metadata {
  const isHome = key === "home";
  return pageMetadata({
    href: sitePages[key].href,
    title: page.seoTitle || (isHome ? "Vithana Gems" : page.title),
    // The home page has the name of the business in its own title.
    ownTitle: isHome,
    description: page.seoDescription,
    image: page.shareImage,
  });
}
