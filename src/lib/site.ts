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
 * What works. The owner chooses links from these at /admin/content. Add a page here in the part that makes its route work,
 * and turn on search and currency once they have an effect.
 */
export const liveNavigation: SiteNavigation = {
  pages: ["home", "gems", "wishlist", "compare", "contact"],
  search: true,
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

type Wanted = readonly { page: SitePage; label: string }[];
export type SiteLink = { href: string; label: string };
export type SiteLinks = {
  header: SiteLink[];
  menu: SiteLink[];
  footer: { title: string; links: SiteLink[] }[];
};

/** Reached from the footer only. */
const footerOnly: SitePage[] = ["shippingReturns", "privacy", "terms"];

/** The owner's links, without those to pages that do not work yet. */
export function siteLinks(
  wanted: { header: Wanted; footer: readonly { title: string; links: Wanted }[] },
  navigation: SiteNavigation,
): SiteLinks {
  const live = (links: Wanted) =>
    links
      .filter(({ page }) => navigation.pages.includes(page))
      .map(({ page, label }) => ({ href: sitePages[page].href, label }));
  const own = (pages: readonly SitePage[]) =>
    pages.map((page) => ({ page, label: sitePages[page].label }));
  const menu = [
    ...own(["home"]),
    ...wanted.header,
    ...own(savedPages),
    ...wanted.footer.flatMap(({ links }) => links).filter(({ page }) => !footerOnly.includes(page)),
  ];
  return {
    header: live(wanted.header),
    menu: live(menu.filter(({ page }, index) => menu.findIndex((item) => item.page === page) === index)),
    footer: wanted.footer
      .map(({ title, links }) => ({ title, links: live(links) }))
      .filter(({ links }) => links.length > 0),
  };
}

/** The stone that a link of ours leads to, or null for any other link. */
export function linkedGem(href: string): string | null {
  if (!href.startsWith("/")) return null;
  const { pathname } = new URL(href, "https://site.invalid");
  const start = `${sitePages.gems.href}/`;
  return pathname.startsWith(start) ? pathname.slice(start.length) : null;
}

/** False for a link to one of our own pages that visitors cannot open yet. */
export function linkWorks(href: string, navigation: SiteNavigation): boolean {
  if (!href.startsWith("/")) return true;
  const { pathname } = new URL(href, "https://site.invalid");
  const page = (Object.keys(sitePages) as SitePage[]).find(
    (key) =>
      pathname === sitePages[key].href ||
      (key === "gems" && pathname.startsWith(`${sitePages.gems.href}/`)),
  );
  return page !== undefined && navigation.pages.includes(page);
}
