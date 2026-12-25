import "server-only";
import type { Metadata } from "next";
import { io } from "next/cache";
import { cache } from "react";
import {
  contentPhotos,
  contentSchemas,
  startingContent,
  type AnyContent,
  type ContentKey,
  type ContentValues,
  type PageKey,
} from "@/lib/content";
import { liveNavigation, siteLinks, type SiteNavigation } from "@/lib/site";
import { connectDatabase } from "./database";
import { findFeaturedGems } from "./gems";
import { Asset } from "./models/asset";
import { Content } from "./models/content";
import {
  toPublicBanners,
  toPublicBrand,
  toPublicPage,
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

/** For the pages that always exist. One read serves a page and its metadata. */
export const getStandardPage = cache(
  async (key: "home" | "gems" | "contact"): Promise<PublicPage> => {
    const values = await publishedOrStandard(key);
    return toPublicPage(values, await loadContentPhotos(values), liveNavigation);
  },
);

export async function getBanners() {
  const values = await publishedOrStandard("banners");
  return toPublicBanners(values, await loadContentPhotos(values), liveNavigation);
}

/** The owner's chosen stones, or those ticked as featured until a list is published. */
export async function getFeatured() {
  // Outside the `try`, because Next.js stops the page here ahead of a request.
  await io();
  try {
    const chosen = await readPublished("featured");
    return await findFeaturedGems(chosen?.references ?? null);
  } catch (error) {
    // The home page is complete without them, also when the database is away.
    console.error("The featured stones could not be read.", error);
    return [];
  }
}

/** Header, menu and footer. The header and the footer share one read. */
export const getShellContent = cache(async (navigation: SiteNavigation) => {
  const [links, brand] = await Promise.all([
    publishedOrStandard("navigation"),
    publishedOrStandard("brand"),
  ]);
  return { links: siteLinks(links, navigation), brand: toPublicBrand(brand) };
});

export function toMetadata(key: PageKey, page: PublicPage): Metadata {
  const { title, seoTitle, seoDescription, shareImage } = page;
  const description = seoDescription || undefined;
  const shown = seoTitle || (key === "home" ? "Vithana Gems" : title);
  return {
    // The home page has the name of the business in its own title.
    title: key === "home" ? { absolute: shown } : shown,
    ...(description && { description }),
    ...(shareImage && {
      openGraph: {
        title: shown,
        ...(description && { description }),
        images: [
          {
            url: shareImage.url,
            alt: shareImage.alt,
            ...(shareImage.width && shareImage.height
              ? { width: shareImage.width, height: shareImage.height }
              : {}),
          },
        ],
      },
    }),
  };
}
