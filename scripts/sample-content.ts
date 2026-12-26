import {
  startingContent,
  type Block,
  type ContentKey,
  type ContentValues,
} from "@/lib/content";
import { id, scenes } from "./fixtures";
import { referenceOf } from "./sample-stones";

// Texts for every page of the sample shop. Each says that it is a sample. They make
// no promise and state no policy, because those can only come from the owner.

const p = (text: string): Block => ({ type: "paragraph", text });
const h = (text: string): Block => ({ type: "heading", text });
const list = (...lines: string[]): Block => ({ type: "list", text: lines.join("\n") });
const link = (label: string, href: string): Block => ({ type: "link", label, href });
const scene = (name: (typeof scenes)[number]["name"]) =>
  id(0x30, scenes.findIndex((entry) => entry.name === name) + 1);
const photo = (name: (typeof scenes)[number]["name"], caption = ""): Block => ({
  type: "photo",
  photo: scene(name),
  caption,
});

const NOTICE = "Sample text for trying out the site. It is not approved, and nothing in it is a fact about the business.";
const filler =
  "Sample text. The owner's own words will stand here. This paragraph only shows how much room they have and how the lines run.";

const page = <K extends ContentKey>(key: K, change: Partial<ContentValues[K]>): ContentValues[K] => ({
  ...startingContent[key],
  ...change,
});

/** Headings that name what the owner must supply, with no answer filled in. */
const policy = (title: string, topics: string[]) => ({
  title,
  blocks: [
    p(NOTICE),
    ...topics.flatMap((topic) => [h(topic), p(`Sample text. The owner's rules on this will stand here: ${topic.toLowerCase()}.`)]),
  ],
  seoDescription: `Sample description of the page “${title}”.`,
});

const quote = {
  visible: true,
  mayQuote: true,
  mayName: true,
  verification: "Sample only. There is no such buyer.",
  permission: "Sample only. Nobody was asked.",
};
const testimonials = [
  { ...quote, quote: "Sample quote, not from a real buyer. It stands where a buyer's own words will be.", name: "Sample Buyer One", place: "Sample Town" },
  { ...quote, quote: `Sample quote, not from a real buyer. ${filler} ${filler}`, name: "Sample Buyer Two", place: "" },
  // Allowed the words, but not the name.
  { ...quote, quote: "Sample quote, not from a real buyer, who did not want to be named.", name: "", place: "", mayName: false },
];

const home = page("home", {
  title: "Gemstones from Sri Lanka",
  blocks: [
    photo("stones", "Sample drawing, not a photograph"),
    p("Sample shop: every stone, price and person here is made up."),
    h("Sample story"),
    p(filler),
    photo("hills", "Sample drawing, not a photograph"),
    p(filler),
    link("Read the sample story", "/about"),
  ],
  seoTitle: "Sample shop",
  seoDescription: "Sample description of the home page.",
  shareImage: scene("stones"),
});

const about = page("about", {
  title: "Our Story (sample)",
  blocks: [
    p(NOTICE),
    photo("hills", "Sample drawing, not a photograph"),
    h("Sample chapter one"),
    p(filler),
    h("Sample chapter two"),
    p(`${filler}\n\n${filler}`),
    photo("bench", "Sample drawing, not a photograph"),
    list("Sample point one", "Sample point two", "Sample point three"),
    link("Browse the sample stones", "/gems"),
  ],
  seoDescription: "Sample description of the story.",
});

const brand = page("brand", {
  tagline: "Sample shop with made-up stones.",
  email: "shop@example.com",
  // No Sri Lankan number starts with a zero, so nobody can be reached here.
  phone: "+94 00 000 0000",
  whatsapp: "+94 00 000 0000",
  address: "Sample House\n1 Sample Road\nSample Town",
  hours: "Sample hours: Monday to Friday, 9.00 to 17.00, Sri Lankan time",
  // The network's own front page. It is nobody's account.
  social: [{ network: "instagram", url: "https://www.instagram.com/", verified: true }],
  smallPrint: "Sample data only. No stone, price, person or address here is real.",
});

const banner = { photo: "", linkLabel: "", href: "", visible: true };
const banners = page("banners", {
  banners: [
    { ...banner, heading: "Sample banner with a picture", text: "Sample text. It leads to the sapphires.", photo: scene("bench"), linkLabel: "See the sample sapphires", href: "/gems?category=demo-sapphires" },
    { ...banner, heading: "Sample banner without a picture", text: "Sample text, and no link." },
    { ...banner, heading: "Hidden sample banner", text: "Visitors do not see this one.", visible: false },
  ],
});

const guide = (key: "buyingGuide" | "authenticity", title: string) =>
  page(key, { title, blocks: [p(NOTICE), ...startingContent[key].blocks] });

const faq = page("faq", {
  title: "FAQ (sample)",
  blocks: [p(NOTICE)],
  questions: [
    ...startingContent.faq.questions,
    { question: "Sample question with a long answer?", answer: `${filler}\n\n${filler}`, visible: true },
    { question: "Hidden sample question?", answer: "Visitors do not see this one.", visible: false },
  ],
});

const terms = page("terms", policy("Terms (sample)", ["Who we are", "How a sale is agreed", "Payment", "Liability", "Which law applies"]));
const navigation = page("navigation", {
  header: startingContent.navigation.header.map((item) =>
    item.page === "about" ? { ...item, label: "Sample Story" } : item,
  ),
});

/** What the administrator did, oldest first, and how many days ago. */
export type ContentStep<K extends ContentKey = ContentKey> = { ago: number } & (
  | { action: "saved"; values: ContentValues[K] }
  | { action: "published" }
  | { action: "withdrawn" }
  | { action: "restored"; from: number }
);
export type ContentHistory = {
  [K in ContentKey]: {
    steps: ContentStep<K>[];
    /** Above 1 when earlier versions were deleted for good. */
    first?: number;
  };
};

const once = <K extends ContentKey>(values: ContentValues[K], ago: number) => ({
  steps: [
    { action: "saved", values, ago: ago + 1 },
    { action: "published", ago },
  ] as ContentStep<K>[],
});

export const contentHistory: ContentHistory = {
  home: {
    steps: [
      { action: "saved", values: { ...home, blocks: home.blocks.slice(0, 2) }, ago: 61 },
      { action: "published", ago: 60 },
      { action: "saved", values: home, ago: 21 },
      { action: "published", ago: 20 },
    ],
  },
  gems: once(page("gems", { blocks: [p("Sample shop: these stones and prices are made up.")] }), 58),
  about: {
    // Visitors see the first version while a newer one waits in the draft.
    steps: [
      { action: "saved", values: about, ago: 56 },
      { action: "published", ago: 55 },
      { action: "saved", values: { ...about, blocks: [...about.blocks, p("Sample text that visitors do not see yet.")] }, ago: 3 },
    ],
  },
  contact: once(page("contact", { blocks: [p("Sample shop. A message sent here reaches nobody but you."), ...startingContent.contact.blocks] }), 54),
  buyingGuide: once(guide("buyingGuide", "Buying Guide (sample)"), 50),
  authenticity: once(guide("authenticity", "Certification and Authenticity (sample)"), 50),
  faq: once(faq, 48),
  testimonials: {
    first: 3,
    steps: [
      {
        action: "saved",
        // The last one has no permission, so it stays hidden.
        values: page("testimonials", {
          title: "Testimonials (sample)",
          testimonials: [...testimonials, { ...quote, quote: "Sample quote that nobody allowed.", name: "Sample Buyer Four", place: "", visible: false, mayQuote: false, mayName: false, permission: "" }],
        }),
        ago: 41,
      },
      { action: "published", ago: 40 },
    ],
  },
  shippingReturns: once(page("shippingReturns", policy("Shipping and Returns (sample)", ["Where we send", "Carriers and insurance", "Costs", "Customs and taxes", "Returns"])), 38),
  privacy: once(
    page("privacy", {
      title: "Privacy (sample)",
      blocks: [p(NOTICE), ...startingContent.privacy.blocks, h("Who is responsible"), p("Sample text. The owner's name and address for questions will stand here.")],
    }),
    38,
  ),
  terms: {
    // A change was published, then the first version was brought back.
    steps: [
      { action: "saved", values: terms, ago: 37 },
      { action: "published", ago: 36 },
      { action: "saved", values: { ...terms, title: "Terms, second sample" }, ago: 12 },
      { action: "published", ago: 11 },
      { action: "restored", from: 1, ago: 10 },
      { action: "published", ago: 9 },
    ],
  },
  brand: {
    // The second link was never confirmed. Such a link cannot be published, so it waits.
    steps: [
      { action: "saved", values: brand, ago: 53 },
      { action: "published", ago: 52 },
      { action: "saved", values: { ...brand, social: [...brand.social, { network: "youtube", url: "https://www.youtube.com/", verified: false }] }, ago: 2 },
    ],
  },
  navigation: {
    // Visitors get the standard links again.
    steps: [
      { action: "saved", values: navigation, ago: 30 },
      { action: "published", ago: 29 },
      { action: "withdrawn", ago: 25 },
    ],
  },
  banners: once(banners, 19),
  featured: once(
    { references: ["VG-001", referenceOf("Demo Pink Orange Sapphire"), referenceOf("Demo Oiled Emerald"), referenceOf("Demo Colour Change Garnet"), "VG-014"] },
    18,
  ),
};
