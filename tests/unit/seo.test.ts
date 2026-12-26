import { expect, test } from "vitest";
import { categoryHref, isListable, parseCatalogueQuery } from "@/lib/catalogue";
import type { PublicGem } from "@/lib/gem";
import { gemData, gemMetadata, organisationData, searchTexts, shareImage, shorten } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";

const gem: PublicGem = {
  reference: "VG-100",
  slug: "test-stone",
  name: "Test Stone",
  description: null,
  category: null,
  type: null,
  caratMilli: null,
  lengthMicron: null,
  widthMicron: null,
  depthMicron: null,
  colour: null,
  shape: null,
  cut: null,
  clarity: null,
  transparency: null,
  origin: null,
  treatment: null,
  treatmentNote: null,
  classification: null,
  report: null,
  cover: null,
  gallery: [],
  featured: false,
  stock: "sold",
  quotable: false,
  prices: { USD: 12_345, LKR: 6_789_000 },
  publishedAt: null,
};

test("only the catalogue and its categories may be listed", () => {
  const listable = (params: Record<string, string>) => isListable(parseCatalogueQuery(params));
  expect(listable({})).toBe(true);
  expect(listable({ category: "sapphires", currency: "LKR" })).toBe(true);
  expect(listable({ sort: "newest", utm_source: "x", colour: "" })).toBe(true);
  for (const params of [
    { q: "blue" },
    { colour: "blue" },
    { report: "yes" },
    { sort: "carat-asc" },
    { minCarat: "1" },
    { after: "0-1-de3000030000000000000001" },
  ] as Record<string, string>[]) {
    expect(listable(params), JSON.stringify(params)).toBe(false);
  }
});

test("a stone without details is described without inventing any", () => {
  expect(gemMetadata(gem).description).toBe("Sold. Gemstone VG-100 at Vithana Gems.");
  expect(gemMetadata({ ...gem, stock: "available", caratMilli: 1520, colour: "Blue" }).description).toBe(
    "Available. 1.52 ct, Blue. Gemstone VG-100 at Vithana Gems.",
  );
  expect(gemData(gem, [])).toEqual({
    "@context": "https://schema.org",
    "@type": "Product",
    name: "Test Stone",
    sku: "VG-100",
    url: "https://vithanagems.com/gems/test-stone",
    additionalProperty: [],
  });
  expect(JSON.stringify([gemMetadata(gem), gemData(gem, [])])).not.toMatch(/12345|123\.45|67890/);
});

test("a page without texts for search engines uses its title and opening", () => {
  const page = { title: "A title", blocks: [], seoTitle: "", seoDescription: "" };
  expect(searchTexts(page, false)).toEqual({
    title: "A title",
    description: "A title at Vithana Gems.",
  });
  expect(searchTexts(page, true).title).toBe("Vithana Gems | A title");
  expect(searchTexts({ ...page, title: "Vithana Gems of Ratnapura" }, true).title).toBe(
    "Vithana Gems of Ratnapura",
  );
  const blocks = [
    { type: "heading", text: "First" },
    { type: "paragraph", text: "Two\nlines." },
    { type: "paragraph", text: "Later." },
  ];
  expect(searchTexts({ ...page, blocks }, false).description).toBe("Two lines.");
  const own = { seoTitle: "Own title", seoDescription: "Own words." };
  expect(searchTexts({ ...page, blocks, ...own }, true)).toEqual({
    title: "Own title",
    description: "Own words.",
  });
});

test("long text is cut between words", () => {
  expect(shorten("  Two\n words ")).toBe("Two words");
  expect(shorten("One two, three", 10)).toBe("One two\u2026");
  expect(shorten("x".repeat(20), 10)).toBe(`${"x".repeat(10)}\u2026`);
});

test("a shared photograph has the size that is really sent", () => {
  const photo = { url: "/photos/a.jpg", alt: "A stone", width: 2400, height: 1800 };
  expect(shareImage(photo)).toEqual({
    url: "/_next/image?url=%2Fphotos%2Fa.jpg&w=1200&q=75",
    alt: "A stone",
    width: 1200,
    height: 900,
  });
  expect(shareImage({ ...photo, width: 800, height: 600 })).toMatchObject({ width: 800, height: 600 });
  expect(shareImage({ ...photo, width: null })).not.toHaveProperty("width");
  expect(shareImage(null).url).toBe("/share.png");
});

test("the business is described only by what it has published", () => {
  const nothing = { tagline: "", email: "", phone: "", address: "", social: [] };
  expect(Object.keys(organisationData(nothing))).toEqual(["@context", "@type", "name", "url"]);
  expect(
    organisationData({ ...nothing, social: [{ url: "https://instagram.com/test" }] }).sameAs,
  ).toEqual(["https://instagram.com/test"]);
});

test("addresses are absolute and the home page has no slash", () => {
  expect(absoluteUrl("/")).toBe("https://vithanagems.com");
  expect(absoluteUrl(categoryHref("rubies"))).toBe("https://vithanagems.com/gems?category=rubies");
});
