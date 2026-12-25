# Vithana Gems: project brief

Durable scope for vithanagems.com. Read this before every part.

## Scope

- One seller and one administrator. Sri Lankan and international visitors. English only.
- A guest can search, compare, save and request a quotation without an account.
- Negotiation, payment and delivery happen directly with the seller.
- Excluded: buyer accounts, shopping cart, checkout, payments, order management, live chat and other sellers.

## Public pages

| Page | Path |
| --- | --- |
| Home | `/` |
| Gem Catalogue | `/gems` |
| Gem Details | `/gems/[slug]` |
| Wishlist | `/wishlist` |
| Compare | `/compare` |
| About and Our Story | `/about` |
| Contact | `/contact` |
| Buying Guide | `/buying-guide` |
| Certification and Authenticity | `/authenticity` |
| FAQ | `/faq` |
| Testimonials | `/testimonials` |
| Shipping and Returns | `/shipping-returns` |
| Privacy | `/privacy` |
| Terms | `/terms` |

## Stones and quotations

- Each stone has its own ID, photos with zoom, an optional report, two independently entered prices (USD and LKR) and a status: Available, Reserved or Sold.
- Never convert one price into the other.
- Sold listings stay public. Quotes are accepted only for available stones.
- Submitting a request never reserves a stone.
- The actual sale price is private in every case. Never expose it.

## Administration

The administrator manages content, stock, enquiries, email follow-up, reports, search visibility and spreadsheet transfers.

## Visual direction

Royal luxury: deep navy, restrained gold and white.

## Stack

- Next.js App Router for all UI and backend work, strict TypeScript, React, Tailwind CSS, ESLint, pnpm.
- MongoDB Atlas with Mongoose. Vercel hosting and managed storage.
- Default services: Vercel Blob (files), Resend (email), Clerk (administrator sign-in with MFA). Keep an equivalent working integration if it satisfies the same contracts.

## Provisional choices: awaiting owner confirmation

Held in one validated object, `src/lib/settings.ts`.

| Choice | Current default | Alternative |
| --- | --- | --- |
| Launch inventory | Individual cut and polished gems | Other categories and product range |
| First currency shown | USD | LKR |
| Phone or WhatsApp | Required | Optional when replying by email |
| Sold gems | Last listed price visible | Hide the price, keep the listing |

## Conventions

- `src/app` routes, `src/components` shared UI, `src/lib` code safe for browser and server, `src/server` server-only code. Server modules start with `import "server-only";`.
- Inventory, money, authentication and quotation rules are enforced on the server.
- Validate external input with Zod. Import from `src` using `@/`.
- Tests: `tests/unit/*.test.ts`, `tests/integration/*.test.ts`, `tests/e2e/*.spec.ts`. Browser tests import `test` from `tests/e2e/test.ts`, which blocks outside requests. Tests never contact production.
- Add each new environment variable, with an empty value, to `.env.example`; tests blank every name listed there. Real values go only in `.env.local` or provider dashboards.
- Read the guides in `node_modules/next/dist/docs/` before using a Next.js API. Cache Components is on. Error boundaries receive `retry`.
- `.claude/` is the prompt pack. Never edit it during a build, serve it or deploy it.
- Never invent gemstones, prices, testimonials, contact details, certificates or policies. Record what is missing in PROGRESS.md.
- Do not push, deploy, change DNS, buy services or touch production data without explicit owner authorisation.
