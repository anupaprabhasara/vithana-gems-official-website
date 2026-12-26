import { z } from "zod";
import "./zod-in-browser";
import { objectIdSchema, referenceSchema } from "./gem-input";
import { footerGroups, headerPages, sitePages, type SitePage } from "./site";
import { authenticityDraft, buyingGuideDraft, faqDraft, privacyDraft } from "./starting-pages";

// The texts and choices the administrator may edit. Everything is plain text
// in a fixed structure, so no markup or script can be entered or shown.

const MARKUP = /<[a-z!/?]/i;
/** Control characters other than a new line and a tab. */
const HIDDEN = /[^\P{Cc}\n\t]/u;

const plain = (max: number) =>
  z
    .string()
    .max(max, `Use at most ${max} characters.`)
    .refine((text) => !MARKUP.test(text), "Markup is not accepted. Write plain text.")
    .refine((text) => !HIDDEN.test(text), "Remove the hidden characters from this text.");
const line = (max: number) =>
  z
    .string()
    .transform((text) => text.trim().replace(/\s+/g, " "))
    .pipe(plain(max));
/** A blank line starts a new paragraph. */
const prose = (max: number) =>
  z
    .string()
    .transform((text) => text.replace(/\r\n?/g, "\n").trim())
    .pipe(plain(max));

const PRIVATE_PATH = /^\/(admin|api|dev|_next)(\/|$)/i;

/** A page of this site, or a secure web, mail or telephone address. */
export function isSafeHref(href: string): boolean {
  if (/[\s\\<>"'`]/.test(href) || HIDDEN.test(href)) return false;
  if (/^mailto:[^@?]+@[^@?]+\.[^@?]+$/i.test(href)) return true;
  if (/^tel:\+?[0-9-]{5,20}$/i.test(href)) return true;
  const inside = href.startsWith("/");
  if (!inside && !/^https:\/\//i.test(href)) return false;
  const base = "https://site.invalid";
  if (!URL.canParse(href, base)) return false;
  const url = new URL(href, base);
  if (inside) return url.origin === base && !PRIVATE_PATH.test(url.pathname);
  return !url.username && !url.password && url.hostname.includes(".");
}

const href = z
  .string()
  .trim()
  .max(500, "This address is too long.")
  .refine(
    (value) => value === "" || isSafeHref(value),
    "Start with / for a page of this site, or with https://, mailto: or tel:.",
  );
/** An approved photograph from the media library, or "" for none. */
const photo = z.union([z.literal(""), objectIdSchema]);
const pageKey = z.enum(Object.keys(sitePages) as [SitePage, ...SitePage[]]);

export const blockTypes = ["paragraph", "heading", "list", "photo", "link"] as const;

const block = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("paragraph"), text: prose(5000) }),
  z.strictObject({ type: z.literal("heading"), text: line(120) }),
  z.strictObject({ type: z.literal("list"), text: prose(5000) }),
  z.strictObject({ type: z.literal("photo"), photo, caption: line(200) }),
  z.strictObject({ type: z.literal("link"), label: line(80), href }),
]);
export type Block = z.output<typeof block>;

const page = z.strictObject({
  title: line(80),
  blocks: z.array(block).max(80, "A page can have 80 sections."),
  seoTitle: line(70),
  seoDescription: line(200),
  shareImage: photo,
});
const question = z.strictObject({
  question: line(200),
  answer: prose(3000),
  visible: z.boolean(),
});
export type Question = z.output<typeof question>;

const testimonial = z.strictObject({
  quote: prose(2000),
  name: line(80),
  place: line(80),
  visible: z.boolean(),
  /** The buyer allowed these words, and separately their name and place. */
  mayQuote: z.boolean(),
  mayName: z.boolean(),
  /** Private: how the seller knows that it is genuine and allowed. */
  verification: prose(1000),
  permission: prose(1000),
});
export type Testimonial = z.output<typeof testimonial>;

const banner = z.strictObject({
  heading: line(100),
  text: prose(400),
  photo,
  linkLabel: line(60),
  href,
  visible: z.boolean(),
});
export type Banner = z.output<typeof banner>;

export const socialNetworks = {
  facebook: { label: "Facebook", host: "facebook.com" },
  instagram: { label: "Instagram", host: "instagram.com" },
  linkedin: { label: "LinkedIn", host: "linkedin.com" },
  pinterest: { label: "Pinterest", host: "pinterest.com" },
  tiktok: { label: "TikTok", host: "tiktok.com" },
  x: { label: "X", host: "x.com" },
  youtube: { label: "YouTube", host: "youtube.com" },
} as const;
export type SocialNetwork = keyof typeof socialNetworks;

const social = z
  .strictObject({
    network: z.enum(Object.keys(socialNetworks) as [SocialNetwork, ...SocialNetwork[]]),
    url: href,
    /** The seller opened the link and it is their own account. */
    verified: z.boolean(),
  })
  .refine(
    ({ network, url }) => {
      if (url === "") return true;
      const { host } = socialNetworks[network];
      if (!/^https:/i.test(url) || !URL.canParse(url)) return false;
      const { hostname } = new URL(url);
      return hostname === host || hostname.endsWith(`.${host}`);
    },
    { path: ["url"], message: "Enter the full https:// address on that network." },
  );
export type SocialLink = z.output<typeof social>;

const phone = line(30).refine(
  (value) => value === "" || /^\+[0-9][0-9 ()-]{6,}$/.test(value),
  "Start with + and the country code, for example +94.",
);
const brand = z.strictObject({
  tagline: line(160),
  email: line(254).refine(
    (value) => value === "" || z.email().safeParse(value).success,
    "Enter a complete email address.",
  ),
  phone,
  whatsapp: phone,
  address: prose(300),
  hours: prose(300),
  social: z.array(social).max(10),
  smallPrint: line(200),
});

const navItem = z.strictObject({ page: pageKey, label: line(30) });
export type NavItem = z.output<typeof navItem>;
const navigation = z.strictObject({
  header: z.array(navItem).max(7, "The header can hold 7 links."),
  footer: z
    .array(z.strictObject({ title: line(40), links: z.array(navItem).max(12) }))
    .max(4, "The footer can hold 4 groups."),
});
export type FooterGroup = z.output<typeof navigation>["footer"][number];

export const contentSchemas = {
  home: page,
  gems: page,
  about: page,
  contact: page,
  buyingGuide: page,
  authenticity: page,
  faq: page.extend({ questions: z.array(question).max(60) }),
  testimonials: page.extend({ testimonials: z.array(testimonial).max(60) }),
  shippingReturns: page,
  privacy: page,
  terms: page,
  brand,
  navigation,
  banners: z.strictObject({ banners: z.array(banner).max(10) }),
  featured: z.strictObject({
    references: z
      .array(referenceSchema)
      .max(12, "Choose at most 12 stones.")
      .refine((list) => new Set(list).size === list.length, "A stone was chosen twice."),
  }),
};

export type ContentKey = keyof typeof contentSchemas;
export type ContentValues = { [K in ContentKey]: z.output<(typeof contentSchemas)[K]> };
export type AnyContent = ContentValues[ContentKey];
export type PageValues = ContentValues["about"] & {
  questions?: Question[];
  testimonials?: Testimonial[];
};
export const contentKeys = Object.keys(contentSchemas) as ContentKey[];
export const siteContentKeys = ["brand", "navigation", "banners", "featured"] as const;
export type PageKey = Exclude<ContentKey, (typeof siteContentKeys)[number]>;
export const isPageKey = (key: ContentKey): key is PageKey =>
  !(siteContentKeys as readonly string[]).includes(key);

export const parseContentKey = (value: unknown): ContentKey | null =>
  contentKeys.find((key) => key === value) ?? null;

export const contentTitles: Record<ContentKey, string> = {
  home: "Home page",
  gems: "Catalogue page",
  about: "Our Story",
  contact: "Contact",
  buyingGuide: "Buying Guide",
  authenticity: "Certification and Authenticity",
  faq: "FAQ",
  testimonials: "Testimonials",
  shippingReturns: "Shipping and Returns",
  privacy: "Privacy",
  terms: "Terms",
  brand: "Brand and contact details",
  navigation: "Navigation and footer",
  banners: "Home page banners",
  featured: "Featured stones",
};

export const contentFieldLabels: Record<string, string> = {
  title: "Title",
  blocks: "Sections",
  seoTitle: "Search title",
  seoDescription: "Search description",
  shareImage: "Sharing image",
  questions: "Questions",
  testimonials: "Testimonials",
  tagline: "Tagline",
  email: "Email",
  phone: "Phone",
  whatsapp: "WhatsApp",
  address: "Address",
  hours: "Opening hours",
  social: "Social links",
  smallPrint: "Small print",
  header: "Header links",
  footer: "Footer links",
  banners: "Banners",
  references: "Featured stones",
};

/** The top-level fields that differ, by name. */
export function changedFields(before: AnyContent | null, after: AnyContent): string[] {
  const old = (before ?? {}) as Record<string, unknown>;
  const now = after as Record<string, unknown>;
  return Object.keys(now).filter(
    (field) => JSON.stringify(old[field]) !== JSON.stringify(now[field]),
  );
}

const blankPage = (key: SitePage) => ({
  title: sitePages[key].label as string,
  blocks: [] as Block[],
  seoTitle: "",
  seoDescription: "",
  shareImage: "",
});
const item = (key: SitePage): NavItem => ({ page: key, label: sitePages[key].label });

/**
 * Where editing starts. Visitors see these for the home, catalogue and contact
 * pages, the navigation and the brand until something is published. Every other
 * page stays out of sight until then, and some hold a suggested draft.
 */
export const startingContent: ContentValues = {
  home: {
    ...blankPage("home"),
    title: "Gemstones from Sri Lanka",
    blocks: [{ type: "paragraph", text: "For local and international buyers." }],
    seoDescription: "Gemstones from Sri Lanka, for local and international buyers.",
  },
  gems: {
    ...blankPage("gems"),
    seoDescription: "Browse individual gemstones from Vithana Gems, with prices in USD and LKR.",
  },
  about: blankPage("about"),
  contact: {
    ...blankPage("contact"),
    blocks: [
      {
        type: "paragraph",
        text: "Send us a general question here. To ask about the price of a stone, open its page in the catalogue and request a quotation.",
      },
      { type: "link", label: "Browse the catalogue", href: sitePages.gems.href },
    ],
    seoDescription: "Send a message to Vithana Gems.",
  },
  buyingGuide: { ...blankPage("buyingGuide"), ...buyingGuideDraft },
  authenticity: { ...blankPage("authenticity"), ...authenticityDraft },
  faq: { ...blankPage("faq"), ...faqDraft },
  testimonials: { ...blankPage("testimonials"), testimonials: [] },
  shippingReturns: blankPage("shippingReturns"),
  privacy: { ...blankPage("privacy"), ...privacyDraft },
  terms: blankPage("terms"),
  brand: {
    tagline: "Gemstones from Sri Lanka, for local and international buyers.",
    email: "",
    phone: "",
    whatsapp: "",
    address: "",
    hours: "",
    social: [],
    smallPrint: "",
  },
  navigation: {
    header: headerPages.map(item),
    footer: footerGroups.map(({ title, pages }) => ({ title, links: pages.map(item) })),
  },
  banners: { banners: [] },
  featured: { references: [] },
};

/** True while the text is still the one suggested here, which nobody has approved. */
export const isSuggestion = (key: ContentKey, values: AnyContent): boolean =>
  ["buyingGuide", "authenticity", "faq", "privacy"].includes(key) &&
  !changedFields(startingContent[key], values).some((field) =>
    ["blocks", "questions"].includes(field),
  );

export type ContentProblem = { field: string; message: string };

/** What must be put right before publishing. A draft may be incomplete. */
export function contentProblems(key: ContentKey, values: AnyContent): ContentProblem[] {
  const problems: ContentProblem[] = [];
  const need = (passed: unknown, field: string, message: string) => {
    if (!passed) problems.push({ field, message });
  };

  if ("blocks" in values) {
    need(values.title, "title", "Enter a title.");
    values.blocks.forEach((section, index) => {
      const at = `blocks.${index}`;
      if (section.type === "photo") need(section.photo, `${at}.photo`, "Choose a photograph.");
      else if (section.type === "link") {
        need(section.label, `${at}.label`, "Enter the words of the link.");
        need(section.href, `${at}.href`, "Enter where the link leads.");
      } else need(section.text, `${at}.text`, "Write this section or remove it.");
    });
    const standard = ["home", "gems", "contact", "faq", "testimonials"].includes(key);
    need(standard || values.blocks.length, "blocks", "Add at least one section.");
  }
  if ("questions" in values) {
    need(values.questions.some(({ visible }) => visible), "questions", "Show at least one question.");
    values.questions.forEach((entry, index) => {
      if (!entry.visible) return;
      need(entry.question, `questions.${index}.question`, "Enter the question.");
      need(entry.answer, `questions.${index}.answer`, "Enter the answer.");
    });
  }
  if ("testimonials" in values) {
    need(
      values.testimonials.some(({ visible }) => visible),
      "testimonials",
      "Show at least one testimonial, or withdraw the page.",
    );
    values.testimonials.forEach((entry, index) => {
      if (!entry.visible) return;
      const at = `testimonials.${index}`;
      need(entry.quote, `${at}.quote`, "Enter the buyer's words.");
      need(entry.verification, `${at}.verification`, "Say how you know this is genuine.");
      need(entry.permission, `${at}.permission`, "Say when and how the buyer agreed.");
      need(entry.mayQuote, `${at}.mayQuote`, "The buyer must allow you to publish these words.");
      need(
        entry.mayName || !(entry.name || entry.place),
        `${at}.mayName`,
        "The buyer must allow this, or leave the name and place empty.",
      );
    });
  }
  if ("banners" in values) {
    values.banners.forEach((entry, index) => {
      if (!entry.visible) return;
      const at = `banners.${index}`;
      need(entry.heading, `${at}.heading`, "Enter a heading.");
      need(!entry.href || entry.linkLabel, `${at}.linkLabel`, "Enter the words of the link.");
      need(!entry.linkLabel || entry.href, `${at}.href`, "Enter where the link leads.");
    });
  }
  if ("social" in values) {
    values.social.forEach((entry, index) => {
      need(entry.url, `social.${index}.url`, "Enter the address or remove this link.");
      need(entry.verified, `social.${index}.verified`, "Open the link and confirm it is yours.");
    });
  }
  if ("header" in values) {
    const check = (links: NavItem[], at: string) =>
      links.forEach((link, index) => {
        need(link.label, `${at}.${index}.label`, "Enter the words of the link.");
        need(
          links.findIndex((other) => other.page === link.page) === index,
          `${at}.${index}.page`,
          "This page is already in the list.",
        );
      });
    check(values.header, "header");
    values.footer.forEach((group, index) => {
      need(group.title, `footer.${index}.title`, "Enter a title.");
      check(group.links, `footer.${index}.links`);
    });
  }
  return problems;
}

/** Every photograph the content refers to, with the field that holds it. */
export function contentPhotos(values: AnyContent): { id: string; field: string }[] {
  const found: { id: string; field: string }[] = [];
  if ("blocks" in values) {
    found.push({ id: values.shareImage, field: "shareImage" });
    values.blocks.forEach((section, index) => {
      if (section.type === "photo") {
        found.push({ id: section.photo, field: `blocks.${index}.photo` });
      }
    });
  }
  if ("banners" in values) {
    values.banners.forEach((entry, index) =>
      found.push({ id: entry.photo, field: `banners.${index}.photo` }),
    );
  }
  return found.filter(({ id }) => id !== "");
}

/** Every address the content links to, apart from the navigation. */
export function contentLinks(values: AnyContent): string[] {
  const found: string[] = [];
  if ("blocks" in values) {
    for (const section of values.blocks) if (section.type === "link") found.push(section.href);
  }
  if ("banners" in values) for (const entry of values.banners) found.push(entry.href);
  return found.filter((href) => href !== "");
}

export type ContentState = "unpublished" | "published" | "changed" | "withdrawn";
export const contentStateLabels: Record<ContentState, string> = {
  unpublished: "Never published",
  published: "Published",
  changed: "Published, with newer changes in the draft",
  withdrawn: "Withdrawn",
};

/** One item of content as its editor holds it. */
export type SavedContent = {
  /** 0 until the first save. */
  revision: number;
  state: ContentState;
  values: AnyContent;
};
