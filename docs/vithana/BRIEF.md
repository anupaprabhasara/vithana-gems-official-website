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

The administrator manages content, stock, enquiries, follow-up, reports, search visibility and spreadsheet transfers.

## Visual direction

Royal luxury: deep navy, restrained gold and white. The values live in `src/app/globals.css`; see everything together at `/dev/components` under `pnpm dev`.

- **Colour:** navy `#0B1D36` for text, buttons, header and footer. White page. Gold `#C4A15A` only for hairlines, markers, underlines and accents on navy, never as text on white. Slate for secondary text, mist behind photos, red only for errors.
- **Type:** Cormorant Garamond for headings, Source Sans 3 for everything else, including prices. Both are self-hosted under the SIL Open Font License in `src/fonts`. Until they arrive, stand-ins in `globals.css` take up the same width; measure them again if a font changes.
- **Logo:** "The Setting", approved by the owner on 2026-12-26: the V of the name holds a gold stone. On the pages only `src/components/site/logo-drawing.tsx` draws it, on navy. Its files and every place that shows it are in `docs/vithana/LOGO.md`.
- **Space:** Tailwind's 4-pixel scale. The `shell` class sets the page width and side margins. The full navigation starts at 1024 pixels; below that a menu takes over.
- **Shape:** square corners, thin rules, no shadows or gradients. The small lozenge marks status and notices, always beside words.
- **Photos:** square frames that hold their space. The whole stone is shown, never cropped. A click or tap on a stone's photograph opens it on the whole screen, on navy, with zoom.
- **Home page:** words and photograph stand side by side and never overlap. Without a photograph or a stone, wide screens show a line drawing of a cut stone instead. Categories are an index of names, featured stones are cards and newest stones are rows, so sections do not repeat. The header stays on screen; on wide screens only its row of links does.
- **Controls:** at least 44 pixels high and wide. The focus ring is navy on white and gold on navy, through `surface-white` and `surface-navy`.
- **Motion:** short colour changes only, set once in `globals.css`, and none when the visitor asks for reduced motion.
- **Waiting:** a link or button whose answer takes time turns paler at once (`LinkPending`, `aria-busy`). A loading placeholder is as high as the screen, so the footer does not jump.
- **Wording:** a missing fact is stated ("Weight not specified"), never guessed.

## Stack

- Next.js App Router for all UI and backend work, strict TypeScript, React, Tailwind CSS, ESLint, pnpm.
- MongoDB (Atlas when live) with Mongoose. It holds records, sign-in sessions and limits.
- Vercel Blob, one private store, holds photographs and reports. A database on this computer holds them itself, so development and tests need no account.
- MongoDB and Vercel Blob are the only approved outside services.
- Sign-in and rate limits are our own small modules on Node.js and MongoDB. The site sends no email.
- The site needs a host that runs Node.js. No code depends on a particular one, and the owner has not recorded an approval yet. A comparison and a recommendation are in `docs/vithana/LAUNCH.md`. A Vercel project is already connected to the repository: **a push to `main` may go live at once.** See `docs/vithana/RELEASE.md`.
- **Any other service needs approval first.** Explain why it is required and what it costs, and integrate it only after the owner says yes.
- Keep packages few. Use what Next.js, React, Node.js and the browser offer before adding one, and choose the simplest design that keeps the behaviour and security.

## Provisional choices: awaiting owner confirmation

Edited at `/admin/settings`, where each is ticked once the owner confirms it. The defaults and their rules are in `src/lib/settings.ts`.

| Choice | Current default | Alternative |
| --- | --- | --- |
| Launch inventory | Individual cut and polished gems | Also other products, in categories marked for them |
| First currency shown | USD | LKR |
| Phone or WhatsApp | Required | Optional when replying by email |
| Sold gems | Last listed price visible | Hide the price, keep the listing |
| Buyers' details | Kept until removed by hand | 12, 24 or 36 months after the last change |

## Conventions

- `src/app` routes, `src/components` shared UI, `src/lib` code safe for browser and server, `src/server` server-only code. Server modules start with `import "server-only";`.
- Public pages go in `src/app/(site)`, which supplies the header and footer. The pages in `ownerPages` in `src/lib/site.ts` exist only while the owner has published them: `src/proxy.ts` answers 404 otherwise, and links come from `openPages` in `src/server/content.ts`. Never link to one of them without checking `openPages`.
- Read the currency through `savedCurrency` on the server and `useCurrency` in the browser, inside a Suspense boundary. Call `await io();` before a public database read in a page. A page whose address may not exist needs its 404 from `src/proxy.ts`.
- A catalogue address is read and written only by `parseCatalogueQuery` and `catalogueHref` in `src/lib/catalogue.ts`. A new filter on a fact that `toPublicGem` may hide needs the same rule in `stated` in `src/server/catalogue.ts`.
- A text link that stands alone uses `actionLinkStyles` (44 pixels high and wide); `textLinkStyles` is for links inside a sentence. Buttons that stay at the bottom of a form use `sticky-bar`, which keeps the focused field clear of them. New kinds of page belong in `tests/e2e/layout.spec.ts`.
- One photograph on a page is `eager`: the main one in view. Only the comparison has more, side by side. `sizes` states the real width, without the margins of the page.
- Sample data comes only from `scripts/fixtures.ts` and `scripts/samples.ts`, passes the same rules as real input, and says that it is a sample. A new collection, state or page needs samples there too. Sessions and limit counts are never seeded. Samples go to a local database, or online to `vithana_sample` alone, through `scripts/trial-database.ts`; never loosen that check.
- Pictures are the project's own or licensed for commercial use, stored here and never linked from elsewhere. Each is listed in `docs/vithana/MEDIA.md`. Sample pictures come only from `scripts/stand-ins.ts` and say "SAMPLE" in the picture.
- Routes named `*.dev.tsx` or `*.dev.ts` exist only under `next dev`.
- Inventory, money, authentication and quotation rules are enforced on the server.
- Administrator code lives in `src/server/admin`, `src/app/admin/(signed-in)`, `src/components/admin` and `src/app/api/admin`. Every operation and server action there starts with `await requireAdmin();`, every route handler is wrapped in `adminRoute(…)`, which does the same and answers 401, and every page and layout with `await requireAdminPage();`. `tests/unit/admin-guard.test.ts` enforces this. Only signing in and out are open to everyone. See `docs/vithana/ADMIN-ACCESS.md`. Storefront code never imports from these folders.
- Never put administrator data in a `use cache` function. List a section in `src/lib/admin.ts` in the part that builds its page.
- Server actions that change inventory return `attempt(...)` from `src/server/action-result.ts`, which also refreshes public pages. Forms that can lose work call `useUnsavedWarning`. A page puts its administrator forms inside `WhenReady`, so that nothing can be typed before it is recorded.
- The wishlist and comparison live in the visitor's browser only. Read and change them through `src/components/saved/saved-gems.ts`; their stored form is in `src/lib/saved.ts`. Store stone IDs, never prices, details or contact data.
- Site texts have one structure each in `src/lib/content.ts`: plain text, never markup. Links must pass `isSafeHref`. Public pages read them through `src/server/content.ts`, and a new private field must be left out in `src/server/public-content.ts`. The owner's guide is `docs/vithana/CONTENT-EDITING.md`.
- Files are stored through `src/server/media/storage.ts` only. A visitor may receive a cleaned and approved copy, never an original. See `docs/vithana/MEDIA.md`.
- Visitors' requests go through `src/server/enquiries.ts` only. Their rules are in `src/lib/enquiry.ts`, shared by browser and server. Never log personal details, and never change a saved snapshot. Personal details are removed only through `src/server/admin/privacy.ts`, after a confirmation and never by a timer. A new field about a person must be emptied there too.
- The page itself confirms a request with a reference. Never promise the visitor an email from the site.
- Log a failure near private data with `logFailure` from `src/server/log.ts`, never the error itself. Security headers are in `next.config.ts`; a new outside address must be allowed there, and only where it is needed. See `docs/vithana/SECURITY.md` and `docs/vithana/RECOVERY.md`.
- Visits are counted only through `/api/counts` and `src/server/measure.ts`, as daily totals without anything about the visitor. Never add a field to them that could describe a person. Live and test totals stay apart by `source`; the public addresses are `publicHosts` in `src/lib/site.ts`.
- Metadata of a public page comes from `pageMetadata` in `src/lib/seo.ts`; personal and filtered pages use `unlisted`. Never put a price in metadata or structured data. A new public page belongs in `src/app/sitemap.ts`. See `docs/vithana/SEO.md`.
- Reports never call a listed or offered price revenue. A rate without a denominator is "No data", never 0.
- Spreadsheet columns are fixed in `src/lib/transfer.ts`; never rename one. A new gem field needs a column there and in `toCells` in `src/server/admin/transfers.ts`, unless it is private. The owner's guide is `docs/vithana/SPREADSHEETS.md`.
- Validate external input with Zod. Rules in `src/lib` also run in the browser, so they also import `./zod-in-browser`. Import from `src` using `@/`.
- Tests: `tests/unit/*.test.ts`, `tests/integration/*.test.ts`, `tests/e2e/*.spec.ts`. Browser tests import `test` from `tests/e2e/test.ts`, which blocks outside requests. Tests never contact production. A test that changes a stone takes one for each browser through `ownStone` in `tests/e2e/storefront.ts`. A new feature needs a line in the release checklist in `docs/vithana/QA.md`.
- Add each new environment variable, with an empty value, to `.env.example`; tests blank every name listed there. Real values go only in `.env.local` or the hosting settings.
- A new environment variable also needs a rule in `scripts/config-rules.ts`, which `pnpm config:check` uses. That command only reads and never prints a value. After a change of spreadsheet columns, replace the files in `docs/vithana/templates/`. Launch checklist: `docs/vithana/LAUNCH.md`; what the owner supplies: `docs/vithana/INTAKE.md`.
- Read the guides in `node_modules/next/dist/docs/` before using a Next.js API. Cache Components is on. Error boundaries receive `retry`.
- The owner's guide is `docs/vithana/OWNER-GUIDE.md`, the maintainer's `OPERATIONS.md`, and `INVENTORY.md` lists each requirement with its route and tests. When a button or menu is renamed, change the guide too; `tests/unit/handover.test.ts` checks its bold labels. A new requirement needs a line in the inventory.
- `.claude/` is the prompt pack. Never edit it during a build or serve it.
- The repository on GitHub is public, and so are the logs and files of its workflow. Never let a workflow use a secret or keep traces of browser tests.
- Never invent gemstones, prices, testimonials, contact details, certificates or policies. Record what is missing in PROGRESS.md.
- Do not push, deploy, change DNS, buy services or touch production data without explicit owner authorisation.
