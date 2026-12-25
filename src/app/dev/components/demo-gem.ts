import type { PublicGem } from "@/lib/gem";

// Synthetic. Not a real stone, price or photograph.

const illustration = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800"><g transform="translate(400 380)" stroke="#fff" stroke-opacity=".55" stroke-width="2"><ellipse rx="290" ry="215" fill="#1d4f91"/><path fill="#2f6bb5" d="M-150-95H150L205 0 150 95H-150L-205 0z"/><path fill="none" d="M-150-95L-205-152M150-95L205-152M205 0H290M150 95L205 152M-150 95L-205 152M-205 0H-290M0-95V-215M0 95V215"/></g><text x="400" y="690" text-anchor="middle" font-family="sans-serif" font-size="30" fill="#46546a">Demo illustration, not a photograph</text></svg>`;

export const demoGem: PublicGem = {
  reference: "VG-DEMO",
  slug: "demo-preview-stone",
  name: "Demo Cornflower Blue Sapphire, Cushion Cut with Unusually Long Listing Name",
  description: null,
  category: { name: "Demo Sapphires", slug: "demo-sapphires" },
  type: "Sapphire",
  caratMilli: 12_345,
  lengthMicron: 13_200,
  widthMicron: 11_050,
  depthMicron: null,
  colour: "Blue",
  shape: "Cushion",
  cut: null,
  clarity: null,
  transparency: "transparent",
  origin: null,
  treatment: "heated",
  treatmentNote: null,
  classification: null,
  report: null,
  cover: {
    url: `data:image/svg+xml,${encodeURIComponent(illustration)}`,
    alt: "Demo illustration of an oval blue stone",
    width: 800,
    height: 800,
  },
  gallery: [],
  featured: false,
  stock: "available",
  quotable: true,
  prices: { USD: 12_345_650, LKR: 3_845_000_000 },
  publishedAt: null,
};

/** The same stone in every state a card must handle. */
export const demoStates: { note: string; gem: PublicGem }[] = [
  { note: "Available", gem: demoGem },
  { note: "Reserved", gem: { ...demoGem, stock: "reserved", quotable: false } },
  {
    note: "Sold, price hidden",
    gem: { ...demoGem, stock: "sold", quotable: false, prices: null },
  },
  {
    note: "Missing photo and weight",
    gem: { ...demoGem, cover: null, caratMilli: null },
  },
];
