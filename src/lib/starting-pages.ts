import type { Block, Question } from "./content";
import { sitePages } from "./site";

// Suggested first drafts. They stay private until the owner has checked and
// published them. They say only what this site does and what the references in
// docs/vithana/CONTENT.md support. Never add a promise, a policy or a fact about
// the business here: those come from the owner.

type Draft = { blocks: Block[]; seoDescription: string };

const heading = (text: string): Block => ({ type: "heading", text });
const text = (...paragraphs: string[]): Block => ({
  type: "paragraph",
  text: paragraphs.join("\n\n"),
});
const list = (...lines: string[]): Block => ({ type: "list", text: lines.join("\n") });
const link = (label: string, page: keyof typeof sitePages): Block => ({
  type: "link",
  label,
  href: sitePages[page].href,
});

export const buyingGuideDraft: Draft = {
  seoDescription: "How to compare gemstones by carat weight, measurements, appearance and price.",
  blocks: [
    text(
      "Every gemstone is listed on its own, with its own photographs, facts and price. This guide explains how to read those facts side by side.",
    ),
    heading("Carat weight"),
    text(
      "Carat is a unit of weight, not of size. One carat is 0.2 grams.",
      "Gem materials differ in density, so two different gems of the same weight can differ in size. A sapphire, for example, is denser than a diamond and looks slightly smaller at the same weight and shape.",
    ),
    heading("Measurements"),
    text(
      "Length, width and depth are given in millimetres. Length and width show how large a gemstone looks from above. A deep gemstone carries more of its weight below, so it can look smaller than a shallower one of the same weight.",
      "If you have a setting in mind, compare the measurements rather than the weight.",
    ),
    heading("Appearance"),
    list(
      "Colour: often the most important quality factor in coloured gemstones such as sapphire. Colour can look different in daylight and under a lamp, and on different screens.",
      "Clarity: many natural gemstones have inclusions. What matters is how far they affect the look or the durability.",
      "Cut and shape: these decide the outline and how light returns to the eye.",
    ),
    text("Look at every photograph, and zoom in. Ask us if you would like to know more about what you see."),
    heading("Treatment"),
    text(
      "Heating is a common treatment for some gemstones, including sapphire. Treatment can affect value, so check this line on each page. Where nothing is stated, ask before you decide.",
    ),
    heading("Price"),
    text(
      "Prices are shown in US dollars or Sri Lankan rupees. The two are set separately and are not converted from each other.",
      "Weight alone does not explain a price. Compare gemstones of the same type, and look at colour, clarity, treatment and reports together.",
    ),
    heading("Compare and ask"),
    text(
      "Choose “Compare” on up to four gemstones to see their facts side by side. To discuss a price, open the page of an available gemstone and request a quotation. A request does not reserve the gemstone.",
    ),
    link("Browse gemstones", "gems"),
  ],
};

export const authenticityDraft: Draft = {
  seoDescription:
    "What information accompanies each gemstone, and how to review a laboratory report where there is one.",
  blocks: [
    text(
      "Each gemstone has a page of its own with the facts we can state about it. This page explains what they mean, and what they do not.",
    ),
    heading("What each page tells you"),
    list(
      "A permanent ID, photographs, weight and measurements",
      "Type, colour, cut, shape, clarity and transparency",
      "Origin, treatment and whether the gemstone is natural or synthetic, where this is known",
      "Whether a laboratory report is available",
    ),
    text("“Not specified” means that we make no statement on that point. Please ask us about it."),
    heading("Laboratory reports"),
    text(
      "Not every gemstone has a report. Where one is available, its page names the laboratory and the report number, and you can open a copy.",
      "Compare the weight, the measurements and the description in the report with the page. Many laboratories let you check a report number on their own website. Go to that website yourself rather than through a link that someone sends you.",
    ),
    heading("What a report can tell you"),
    text(
      "A report describes the gemstone that the laboratory examined and lists the treatments it could detect. It is not a valuation. A statement of geographic origin is the opinion of the laboratory, and not every report includes one.",
    ),
    heading("Questions before you buy"),
    text("Send us the ID of the gemstone with your question."),
    link("Contact us", "contact"),
  ],
};

export const faqDraft: { questions: Question[]; seoDescription: string } = {
  seoDescription: "Answers about availability, prices and quotation requests.",
  questions: [
    [
      "How do I know whether a gemstone is available?",
      "Each page shows Available, Reserved or Sold. Only available gemstones can be quoted. Reserved and sold gemstones stay on the site for reference.",
    ],
    [
      "Which currency are prices in?",
      "You can view prices in US dollars or Sri Lankan rupees. The two prices are set separately and are not converted from each other.",
    ],
    [
      "How do I request a quotation?",
      "Open the page of an available gemstone and choose “Request a quotation”. You need no account. You may add an offer of your own in the currency shown.",
    ],
    [
      "Does a request reserve the gemstone?",
      "No. A request, a wishlist and a comparison do not reserve anything.",
    ],
    [
      "What happens after I send a request?",
      "The page shows a reference. Please keep it, because the site does not send a confirmation by email. We read your request and answer you directly.",
    ],
    [
      "Can I pay on this website?",
      "No. Negotiation, payment and delivery are arranged directly with us.",
    ],
    [
      "Where are my wishlist and comparison kept?",
      "Only in the browser you are using. They do not appear on your other devices, and clearing the browser's data removes them.",
    ],
  ].map(([question, answer]) => ({ question, answer, visible: true })),
};

/** Only what the site itself does. What the owner must add is in CONTENT.md. */
export const privacyDraft: Draft = {
  seoDescription: "",
  blocks: [
    heading("What you send us"),
    text(
      "A quotation request holds your name, email address, country, chosen way of contact, any phone or WhatsApp number, message and offer, and the details of the gemstone. A general message holds your name, email address, subject and message. We use them to answer you.",
    ),
    heading("Protection against misuse"),
    text(
      "To limit repeated requests, the site counts them for up to an hour under a coded form of your network address and email address. The server also remembers network addresses for about an hour, without storing them, so that nobody can inflate the counts below.",
    ),
    heading("What we count"),
    text(
      "The site counts how often the page of each gemstone and category is opened, and how quickly pages load on phones and on other devices. It keeps daily totals only. They hold no name, address, message, network address or device identifier. Browsers that ask not to be tracked are left out.",
    ),
    heading("What stays in your browser"),
    list(
      "A cookie named “currency” remembers whether you chose USD or LKR. It lasts up to one year.",
      "Your wishlist and comparison are kept in the storage of your browser. They hold gemstone IDs only.",
    ),
  ],
};
