import type { Metadata } from "next";
import { gemHref } from "./catalogue";
import { formatCarats, stockLabels, type PublicGem, type PublicPhoto } from "./gem";
import { absoluteUrl, sitePages } from "./site";

// What search engines and shared links are told. Prices never appear here: they
// depend on the visitor's currency, may be hidden, and are settled by quotation.

const MAX_DESCRIPTION = 160;
/** One of the widths that next/image offers, and what link previews expect. */
const SHARE_WIDTH = 1200;

/** Stands in wherever there is no photograph. The file is in `public`. */
const standardShareImage = { url: "/share.png", alt: "Vithana Gems", width: 1200, height: 630 };

/** A resized copy, because some apps show no preview for a large photograph. */
export function shareImage(photo: PublicPhoto | null) {
  if (!photo) return standardShareImage;
  const { url, alt, width, height } = photo;
  const scale = width && Math.min(1, SHARE_WIDTH / width);
  return {
    url: `/_next/image?url=${encodeURIComponent(url)}&w=${SHARE_WIDTH}&q=75`,
    alt,
    ...(scale && width && height
      ? { width: Math.round(width * scale), height: Math.round(height * scale) }
      : {}),
  };
}

/** The same for every page. A page that sets its own `openGraph` replaces it whole. */
export const shareDefaults = {
  siteName: "Vithana Gems",
  type: "website",
  locale: "en_GB",
  images: [standardShareImage],
} satisfies Metadata["openGraph"];

/** A public page with one address of its own, whatever else its address holds. */
export function pageMetadata({
  href,
  title,
  description,
  image,
  ownTitle = false,
}: {
  href: string;
  title: string;
  /** Without one, the standard description of the site stands in. */
  description?: string;
  image: PublicPhoto | null;
  /** The title already names the business. */
  ownTitle?: boolean;
}): Metadata {
  return {
    title: ownTitle ? { absolute: title } : title,
    ...(description && { description }),
    alternates: { canonical: absoluteUrl(href) },
    openGraph: {
      ...shareDefaults,
      url: absoluteUrl(href),
      title,
      ...(description && { description }),
      images: [shareImage(image)],
    },
  };
}

/** For pages that belong to one visitor or one moment. Their links may be followed. */
export const unlisted = { index: false, follow: true } as const;

/** One line, cut between words. */
export function shorten(text: string, max = MAX_DESCRIPTION): string {
  const line = text.trim().replace(/\s+/g, " ");
  if (line.length <= max) return line;
  const cut = line.slice(0, max);
  const end = cut.lastIndexOf(" ");
  return `${(end > 0 ? cut.slice(0, end) : cut).replace(/[\s.,;:]+$/, "")}\u2026`;
}

/** The owner's words for search results or, without them, the page's own title and opening. */
export function searchTexts(
  page: {
    title: string;
    blocks: readonly { type: string; text?: string }[];
    seoTitle: string;
    seoDescription: string;
  },
  isHome: boolean,
) {
  const { title, blocks, seoTitle, seoDescription } = page;
  const opening = blocks.find(({ type }) => type === "paragraph")?.text;
  return {
    // The home page has the name of the business in its own title.
    title: seoTitle || (isHome && !title.includes("Vithana Gems") ? `Vithana Gems | ${title}` : title),
    description: seoDescription || shorten(opening ?? `${title} at Vithana Gems.`),
  };
}

export function gemMetadata(gem: PublicGem): Metadata {
  const { name, reference, slug, stock, caratMilli, type, colour, shape, description } = gem;
  const facts = [caratMilli && formatCarats(caratMilli), type, colour, shape].filter(Boolean);
  return pageMetadata({
    href: gemHref(slug),
    title: `${name} (${reference})`,
    description: shorten(
      [
        `${stockLabels[stock]}.`,
        facts.length > 0 && `${facts.join(", ")}.`,
        description ?? `Gemstone ${reference} at Vithana Gems.`,
      ]
        .filter(Boolean)
        .join(" "),
    ),
    image: gem.cover,
  });
}

export function breadcrumbData(
  trail: readonly { href: string; label: string }[],
  current: string,
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      ...trail.map(({ href, label }, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: label,
        item: absoluteUrl(href),
      })),
      { "@type": "ListItem", position: trail.length + 1, name: current },
    ],
  };
}

/** Only what the footer of every page shows as well. */
export function organisationData(brand: {
  tagline: string;
  email: string;
  phone: string;
  address: string;
  social: { url: string }[];
}) {
  const { tagline, email, phone, address, social } = brand;
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Vithana Gems",
    url: absoluteUrl(sitePages.home.href),
    ...(tagline && { description: tagline }),
    ...(email && { email }),
    ...(phone && { telephone: phone }),
    ...(address && { address }),
    ...(social.length > 0 && { sameAs: social.map(({ url }) => url) }),
  };
}

/**
 * The stone as its page shows it. There is deliberately no `offers`: an offer
 * states an amount that a buyer can accept, while here the seller answers each
 * request with a quotation. See docs/vithana/SEO.md.
 */
export function gemData(gem: PublicGem, facts: { label: string; value: string }[]) {
  const { name, reference, slug, description, category, colour, cover, gallery } = gem;
  const photos = [cover, ...gallery].filter((photo) => photo !== null);
  const images = [...new Set(photos.map(({ url }) => absoluteUrl(url)))];
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name,
    sku: reference,
    url: absoluteUrl(gemHref(slug)),
    ...(description && { description }),
    ...(images.length > 0 && { image: images }),
    ...(category && { category: category.name }),
    ...(colour && { color: colour }),
    additionalProperty: facts.map(({ label, value }) => ({
      "@type": "PropertyValue",
      name: label,
      value,
    })),
  };
}
