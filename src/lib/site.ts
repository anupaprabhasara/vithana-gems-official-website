/** Public pages, from the route map in docs/vithana/BRIEF.md. */
export const sitePages = {
  home: { href: "/", label: "Home" },
  gems: { href: "/gems", label: "Gemstones" },
  wishlist: { href: "/wishlist", label: "Wishlist" },
  compare: { href: "/compare", label: "Compare" },
  about: { href: "/about", label: "Our Story" },
  contact: { href: "/contact", label: "Contact" },
  buyingGuide: { href: "/buying-guide", label: "Buying Guide" },
  authenticity: { href: "/authenticity", label: "Authenticity" },
  faq: { href: "/faq", label: "FAQ" },
  testimonials: { href: "/testimonials", label: "Testimonials" },
  shippingReturns: { href: "/shipping-returns", label: "Shipping & Returns" },
  privacy: { href: "/privacy", label: "Privacy" },
  terms: { href: "/terms", label: "Terms" },
} as const;

export type SitePage = keyof typeof sitePages;

/** What the header and footer may offer. */
export type SiteNavigation = {
  pages: readonly SitePage[];
  /** The catalogue at /gems answers ?q=. */
  search: boolean;
  /** Prices are on show and follow the chosen currency. */
  currency: boolean;
};

/**
 * What visitors see. Add a page here in the part that makes its route work,
 * and turn on search and currency once they have an effect.
 */
export const liveNavigation: SiteNavigation = {
  pages: ["home", "gems", "contact"],
  search: false,
  currency: true,
};

/** The finished site, for the development preview. */
export const plannedNavigation: SiteNavigation = {
  pages: Object.keys(sitePages) as SitePage[],
  search: true,
  currency: true,
};

export const headerPages = [
  "gems",
  "about",
  "buyingGuide",
  "authenticity",
  "contact",
] as const satisfies SitePage[];

export const savedPages = ["wishlist", "compare"] as const satisfies SitePage[];

export const footerGroups = [
  { title: "Collection", pages: ["gems", "wishlist", "compare"] },
  {
    title: "Buying with us",
    pages: ["buyingGuide", "authenticity", "shippingReturns", "faq"],
  },
  { title: "Vithana Gems", pages: ["about", "testimonials", "contact"] },
  { title: "Legal", pages: ["privacy", "terms"] },
] as const satisfies { title: string; pages: SitePage[] }[];

/** The given pages that may be linked, in the given order. */
export function linkable(
  wanted: readonly SitePage[],
  navigation: SiteNavigation,
) {
  return wanted
    .filter((page) => navigation.pages.includes(page))
    .map((page) => sitePages[page]);
}
