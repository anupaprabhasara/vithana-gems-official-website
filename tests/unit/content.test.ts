import { expect, test } from "vitest";
import { splitHome } from "@/components/home/opening";
import {
  contentKeys,
  contentProblems,
  contentSchemas,
  isSafeHref,
  isSuggestion,
  startingContent,
  type Block,
  type Testimonial,
} from "@/lib/content";
import { toPublicBrand, toPublicPage } from "@/server/public-content";

const page = (change: object = {}) => ({ ...startingContent.about, ...change });
const accepts = (values: unknown) => contentSchemas.about.safeParse(values).success;
const fields = (key: Parameters<typeof contentProblems>[0], values: never) =>
  contentProblems(key, values).map(({ field }) => field);

test("every item starts from content that its own rules accept", () => {
  for (const key of contentKeys) {
    expect(contentSchemas[key].parse(startingContent[key]), key).toEqual(startingContent[key]);
  }
  // These stand in for visitors before anything is published.
  for (const key of ["home", "gems", "contact", "brand", "navigation"] as const) {
    expect(contentProblems(key, startingContent[key]), key).toEqual([]);
  }
});

test("suggested drafts are complete, marked, and invent nothing", () => {
  for (const key of ["buyingGuide", "authenticity", "faq", "privacy"] as const) {
    const values = startingContent[key];
    expect(contentProblems(key, values), key).toEqual([]);
    expect(isSuggestion(key, values), key).toBe(true);
    expect(isSuggestion(key, { ...values, title: "Other" }), key).toBe(true);
    // No contact details, promises or gaps to fill in.
    expect(JSON.stringify(values), key).not.toMatch(
      /@|https?:|\+\d|guarantee|certified|refund|\bdays\b|TODO|lorem/i,
    );
  }
  const changed = { ...startingContent.privacy, blocks: [{ type: "paragraph" as const, text: "Own" }] };
  expect(isSuggestion("privacy", changed)).toBe(false);
  // Nothing is suggested where only the owner knows the facts.
  for (const key of ["about", "shippingReturns", "terms", "testimonials"] as const) {
    expect(startingContent[key].blocks, key).toEqual([]);
    expect(isSuggestion(key, startingContent[key]), key).toBe(false);
  }
});

test("markup, unknown parts and hidden characters are refused", () => {
  for (const text of [
    "<script>alert(1)</script>",
    "Hello <img src=x onerror=alert(1)>",
    "</p>",
    "<!-- note -->",
    "a\u0000b",
  ]) {
    expect(accepts(page({ blocks: [{ type: "paragraph", text }] })), text).toBe(false);
    expect(accepts(page({ title: text })), text).toBe(false);
    expect(accepts(page({ seoDescription: text })), text).toBe(false);
  }
  expect(accepts(page({ blocks: [{ type: "html", text: "Hello" }] }))).toBe(false);
  expect(accepts(page({ blocks: [{ type: "heading", text: "A", onClick: "b" }] }))).toBe(false);
  expect(accepts(page({ script: "x" }))).toBe(false);
  expect(accepts(page({ shareImage: "https://example.com/x.jpg" }))).toBe(false);
  // Ordinary signs are not markup.
  expect(accepts(page({ blocks: [{ type: "paragraph", text: "Below 1 ct (< 1) & more" }] }))).toBe(
    true,
  );
});

test("only safe addresses can be linked", () => {
  for (const href of [
    "/",
    "/gems?currency=LKR",
    "https://example.com/a?b=c#d",
    "mailto:shop@example.com",
    "tel:+94771234567",
  ]) {
    expect(isSafeHref(href), href).toBe(true);
  }
  for (const href of [
    "javascript:alert(1)",
    "JavaScript:alert(1)",
    "java\nscript:alert(1)",
    " javascript:alert(1)",
    "data:text/html,x",
    "vbscript:x",
    "file:///etc/passwd",
    "http://example.com",
    "//example.com",
    "/\\example.com",
    "https://user:pass@example.com",
    "https://localhost",
    "https:",
    "/admin",
    "/gems/../admin/content",
    "/api/contact",
    "gems",
    "mailto:a@example.com?bcc=b@example.com",
  ]) {
    expect(isSafeHref(href), href).toBe(false);
    const block = { type: "link", label: "x", href };
    // Spaces around an address are removed first.
    if (href.trim() === href) expect(accepts(page({ blocks: [block] })), href).toBe(false);
  }
});

test("a social link must lead to its own network and be checked", () => {
  const brand = (url: string, verified = true) => ({
    ...startingContent.brand,
    social: [{ network: "instagram" as const, url, verified }],
  });
  const valid = (url: string) => contentSchemas.brand.safeParse(brand(url)).success;
  expect(valid("https://www.instagram.com/example")).toBe(true);
  expect(valid("https://instagram.com.example.com/x")).toBe(false);
  expect(valid("https://notinstagram.com/x")).toBe(false);
  expect(valid("/instagram")).toBe(false);
  const unchecked = brand("https://instagram.com/example", false);
  expect(contentProblems("brand", unchecked).map(({ field }) => field)).toEqual([
    "social.0.verified",
  ]);
  expect(toPublicBrand(unchecked).social).toEqual([]);
});

test("publishing names each part that is missing", () => {
  const blocks: Block[] = [
    { type: "heading", text: "" },
    { type: "photo", photo: "", caption: "" },
    { type: "link", label: "Read", href: "" },
  ];
  expect(fields("privacy", page({ title: "", blocks }) as never)).toEqual([
    "title",
    "blocks.0.text",
    "blocks.1.photo",
    "blocks.2.href",
  ]);
  expect(fields("privacy", page() as never)).toEqual(["blocks"]);
  expect(fields("faq", { ...startingContent.faq, questions: [] } as never)).toEqual(["questions"]);
  const twice = { header: [...startingContent.navigation.header.slice(0, 1)], footer: [] };
  twice.header.push(twice.header[0]);
  expect(fields("navigation", twice as never)).toEqual(["header.1.page"]);
});

const entry: Testimonial = {
  quote: "Made-up words for a test.",
  name: "Test Buyer",
  place: "Test Town",
  visible: true,
  mayQuote: true,
  mayName: true,
  verification: "PRIVATE-PROOF",
  permission: "PRIVATE-PERMISSION",
};
const withEntries = (...testimonials: Testimonial[]) => ({
  ...startingContent.testimonials,
  testimonials,
});

test("a testimonial needs proof and the buyer's permission", () => {
  const missing = (change: Partial<Testimonial>) =>
    fields("testimonials", withEntries({ ...entry, ...change }) as never);
  expect(missing({})).toEqual([]);
  expect(missing({ mayQuote: false })).toEqual(["testimonials.0.mayQuote"]);
  expect(missing({ mayName: false })).toEqual(["testimonials.0.mayName"]);
  expect(missing({ mayName: false, name: "", place: "" })).toEqual([]);
  expect(missing({ verification: "", permission: "" })).toEqual([
    "testimonials.0.verification",
    "testimonials.0.permission",
  ]);
  expect(missing({ visible: false })).toEqual(["testimonials"]);
});

test("visitors never receive hidden entries or private notes", () => {
  const { testimonials } = toPublicPage(
    withEntries(
      entry,
      { ...entry, quote: "HIDDEN", visible: false },
      { ...entry, quote: "NOT-ALLOWED", mayQuote: false },
      { ...entry, quote: "Unnamed", mayName: false },
    ),
    new Map(),
    () => true,
  );
  expect(testimonials).toEqual([
    { quote: entry.quote, name: "Test Buyer", place: "Test Town" },
    { quote: "Unnamed", name: "", place: "" },
  ]);
  expect(JSON.stringify(testimonials)).not.toMatch(/PRIVATE|HIDDEN|NOT-ALLOWED/);
});

test("the first photograph and text open the home page, the rest is the story", () => {
  const photo = { url: "/photos/a.jpg", alt: "", width: null, height: null };
  const picture = { type: "photo" as const, photo, caption: "" };
  const second = { ...picture, caption: "Second" };
  const words = (text: string) => ({ type: "paragraph" as const, text });
  const heading = { type: "heading" as const, text: "Story" };
  expect(splitHome({ blocks: [] })).toEqual({ photo: null, text: "", story: [] });
  expect(splitHome({ blocks: [picture, words("One"), heading, second] })).toEqual({
    photo: picture,
    text: "One",
    story: [heading, second],
  });
  expect(splitHome({ blocks: [heading, words("Two")] })).toEqual({
    photo: null,
    text: "",
    story: [heading, words("Two")],
  });
});
