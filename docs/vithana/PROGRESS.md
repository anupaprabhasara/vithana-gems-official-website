# Vithana Gems: progress

**Current state:** Parts 01 to 07 built and verified locally on 2026-12-25. Photographs and reports work with files on this computer; neither Vercel Blob store has been contacted. `/admin` is closed to everyone until the owner finishes the Clerk setup in `docs/vithana/ADMIN-ACCESS.md`. Gems and categories are managed at `/admin/gems` and `/admin/categories`. Visitors can browse `/gems` and each stone in USD or LKR; they cannot ask for a quotation yet. Shared components can be seen at `/dev/components` during development. Atlas has not been contacted. No real content yet.

**Next step:** Part 08, quotation and contact forms (`/vithana next`).

## Checklist

- [x] 01 Create the full-stack project: **verified**
- [x] 02 Build the database and business rules: **verified**
- [x] 03 Design the storefront and navigation: **verified**
- [x] 04 Secure the single administrator account: **verified** locally; real sign-in is a pending external check
- [x] 05 Implement photography and certificate management: **verified** locally; both Blob stores are a pending external check
- [x] 06 Build the seller's inventory tools: **verified** locally
- [x] 07 Connect the public catalogue and currencies: **verified** locally
- [ ] 08 Build quotation and contact forms
- [ ] 09 Deliver confirmation emails and recover failures
- [ ] 10 Complete the enquiry inbox and first sales demo
- [ ] 11 Give the seller control over site content
- [ ] 12 Create the premium home page
- [ ] 13 Finish search, filtering and sorting
- [ ] 14 Polish gem detail, zoom and recommendations
- [ ] 15 Add guest wishlists and comparison
- [ ] 16 Complete the company and buyer information pages
- [ ] 17 Build safe Excel and CSV catalogue transfers
- [ ] 18 Build dashboard reporting and follow-up views
- [ ] 19 Set up SEO and link sharing
- [ ] 20 Refine responsive design, motion and accessibility
- [ ] 21 Review security, privacy and recovery
- [ ] 22 Automate end-to-end tests and continuous integration
- [ ] 23 Prepare real content and service configuration
- [ ] 24 Prepare a release candidate and client preview
- [ ] 25 Launch the approved production release
- [ ] 26 Deliver the owner guide and operating checklist

## Decisions

- Next.js 16.5.3, React 19.3.1, Tailwind CSS 4.3.5, pnpm 12.30.1. Built on Node 26 (LTS until 2029); Node 24 or newer is accepted. Exact versions are in `pnpm-lock.yaml`.
- TypeScript 6.0.3, not 7: `typescript-eslint` supports versions below 6.1 only.
- ESLint 10, as selected by the official scaffold. Three bundled plugins (import, jsx-a11y, react) have not declared ESLint 10 support, so pnpm prints a peer warning. Lint runs without errors.
- Cache Components and Partial Prefetching are on, following the scaffold defaults.
- Header links and search appear when `liveNavigation` in `src/lib/site.ts` turns them on. The catalogue and currency are on; search waits for Part 13.
- The component preview is a development-only route, so its browser tests run against `next dev`; the rest run against the production build.
- Mongoose 9.13.6. Local and test MongoDB is 8.0.16, run by `mongodb-memory-server-core` as a one-member replica set.
- Prices are whole minor units (cents); carats and millimetres are whole thousandths. Input with too many decimals or with commas is refused, never rounded.
- Origin, natural and untreated claims are public only with recorded private evidence. Treated and synthetic are always disclosed. Changing a claim discards its old evidence.
- A lab and report number are public only while an approved certificate file is attached.
- Retired gem slugs point to the gem itself, so redirects cannot chain or loop, and no other gem can take them.
- `revision` on each record guards against overwriting someone else's edit.
- Clerk 7.15.3 (`@clerk/nextjs`), only on `/admin` and `/api/admin`. Its telemetry is off.
- The guard requires the configured user ID and a verified second factor in the session itself, so a changed Clerk setting cannot let in a password alone. Impersonated sessions are refused.
- Every refusal leads to `/admin/sign-in`, which explains it. The redirect may be streamed with status 200; the response holds no private data.
- `createGem` and `updateGem` moved to `src/server/admin/gems.ts` and now require the administrator.
- `@vercel/blob` 3.0.1 and `sharp` 0.35.6. Two stores with their own keys, `BLOB_PRIVATE_READ_WRITE_TOKEN` and `BLOB_PUBLIC_READ_WRITE_TOKEN`; `BLOB_READ_WRITE_TOKEN` is not used. Limits and behaviour: `docs/vithana/MEDIA.md`.
- Visitors only receive images that the server has redrawn. The visitor copy of a report must be an image, because covered text in a PDF can still be read. PDF originals stay private.
- Files are not scanned for viruses, and the screens say so.
- Local media needs `next dev` or a script, and a database on this computer. Its routes are named `*.dev.ts`, so production builds do not contain them.
- The administrator guard also calls `io()`. Without it, Next.js logged prerender errors for database reads on `/admin`, which Part 04 had not noticed.
- Gems are never deleted, only archived. An archived gem is locked until it is restored as a draft.
- Every change to a saved gem goes through `revise` in `src/server/admin/gems.ts`, which repeats all rules. Prices, stock and publication are logged in `inventoryevents` in the same transaction.
- Leaving Sold needs a reason and a confirmation. Stock and publication cannot be set by an ordinary edit.
- A category in use cannot be deleted, and one with published listings cannot be hidden.
- A duplicate copies details and prices, but no photographs, report or evidence.
- The editor sends only edited fields. After a conflict it shows before, saved and own values, and saves nothing until the administrator chooses.
- Browsers without the Navigation API do not ask before the Back button discards work; links, reload and closing the tab always ask.
- Currency: a valid `?currency=` wins, then the visitor's `currency` cookie (one year, holds only the code), then the store default. The server reads it for each request, and the choice is never part of a page prepared in advance.
- Changing currency updates amounts and price order in one step, and removes `minPrice`, `maxPrice` and `page` from the address. Another open tab follows when it is next used.
- With Cache Components, Next.js sends status 200 before a page looks anything up. `src/proxy.ts` therefore answers missing gems (404) and retired addresses (308) for page loads, at the cost of one small database read.
- Public gem reads are not cached, so availability is always current.
- When sold prices are hidden, sold stones come last in price order, because their place would give the price away.
- The catalogue uses page numbers with a fixed `_id` tie-break. Part 13 asks for a cursor.

## Notes for later parts

- Admin upload grants and handlers go under `src/app/api/admin`; outside `/admin` and `/api/admin` the guard cannot read a session and fails.
- Open the site locally as `localhost`, not `127.0.0.1`: Clerk's proxy step loops on the latter.

- If a public read is ever cached: tag it with `cacheTag(CATALOGUE_TAG)` from `src/server/catalogue-cache.ts`. All administrator actions already refresh that tag through `attempt`; nothing is cached yet, so this is untested end to end.
- `GemDetail` in `src/components/gem` draws a stone for visitors and for the admin preview. Its children follow the price; Part 08 puts the quotation action there.
- Part 08: clear a typed offer when `currency` from `useCurrency` changes, and say so. Every component that calls `useCurrency` needs a Suspense boundary.
- Part 13: use `minPrice` and `maxPrice` for price limits, which a change of currency already clears with a notice. Put `currency` in any address that has limits. Wrap price-ordered or price-filtered results in `InPriceOrder`.
- Part 13: retired category slugs are kept as redirects with scope `category`; nothing follows them yet.
- Part 14: `findAvailableGems` offers up to three stones, the same category first. Replace its ranking there.
- Parts 16 and 21: mention the `currency` cookie in the privacy page.
- Part 17: `duplicateGem`, `createGem` and `updateGem` already enforce the import rules. Use `updateGem` with only the filled cells.
- Part 17: import files belong in the private store.
- Part 13: turn on `search` in `liveNavigation`; the form already opens `/gems?q=`.
- Part 15: the header links to Wishlist and Compare have no counts yet.
- Part 13: filters on origin, treatment and classification must follow the same evidence rule as `toPublicGem`, or they would reveal unproven claims.

## Awaiting owner confirmation

Defaults are in `src/lib/settings.ts`: individual cut and polished gems; USD first; phone or WhatsApp required; last listed price visible on sold gems.

## Part 01 evidence (2026-12-25)

| Command | Result |
| --- | --- |
| `pnpm lint` | Pass, no warnings |
| `pnpm typecheck` | Pass |
| `pnpm test:unit` | 3 passed |
| `pnpm test:integration` | 6 passed |
| `pnpm test:e2e` | 6 passed (desktop Chromium and mobile WebKit) |
| `pnpm build` | Pass |

Temporary probes, since removed, confirmed that the error page appears and recovers, and that a value in `.env.local` does not reach the browser-test server. `global-error.tsx` compiles but was not triggered.

Changed paths: all files outside `.claude/` are new.

## Part 02 evidence (2026-12-25)

| Command | Result |
| --- | --- |
| `pnpm lint` | Pass, no warnings |
| `pnpm typecheck` | Pass |
| `pnpm test:unit` | 36 passed |
| `pnpm test:integration` | 22 passed, against a temporary MongoDB replica set |
| `pnpm test:e2e` | Production build passed without a database, then 6 passed |
| `pnpm db:start`, `db:seed`, `db:indexes`, `db:reset` | Worked, including seeding twice, keeping data across a restart, and ignoring a remote `MONGODB_URI` |

Changed paths: `src/lib/{decimal,money,gem,gem-input,settings}.ts`, `src/server/`, `scripts/`, `tests/`, `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `vitest.config.mts`, `.gitignore`, `.vercelignore`, `README.md`.

## Part 03 evidence (2026-12-25)

| Command | Result |
| --- | --- |
| `pnpm lint` | Pass, no warnings |
| `pnpm typecheck` | Pass |
| `pnpm test:unit` | 39 passed |
| `pnpm test:integration` | 22 passed |
| `pnpm test:e2e` | Production build passed, then 39 passed and 1 skipped (Chromium and WebKit) |

The skipped test is the skip link in WebKit, because Safari does not tab to links by default; it passes in Chromium. The tests found and led to fixes for a header too wide for small phones and for focus escaping the menu in WebKit.

Screenshots at 375, 768 and 1440 pixels were inspected, along with the open menu and focus rings. The production build contains no demo data and returns 404 for `/dev/components`. Real devices and screen readers were not tested.

Changed paths: `src/app/`, `src/components/`, `src/fonts/`, `src/lib/site.ts`, `next.config.ts`, `playwright.config.ts`, `tests/e2e/`, `tests/unit/site.test.ts`, `README.md`, `docs/vithana/`.

## Part 04 evidence (2026-12-25)

| Command | Result |
| --- | --- |
| `pnpm lint` | Pass, no warnings |
| `pnpm typecheck` | Pass |
| `pnpm test:unit` | 44 passed |
| `pnpm test:integration` | 26 passed |
| `pnpm test:e2e` | Production build passed, then 69 passed and 1 skipped (the Safari skip link, as in Part 03) |

The browser tests ran in a temporary copy of the project, because `pnpm dev` was open here. They use the production build and Clerk's real token checks against a local key server: no session, wrong user, no second factor, unfinished MFA setup, expired, foreign origin, forged signature, forged headers, missing configuration and authorised access. Clerk's own network service and form were not part of them.

With the development keys in `.env`, the real sign-in form loaded without browser errors. Nobody signed in.

Changed paths: `src/server/admin/`, `src/server/{gems,env}.ts`, `src/server/README.md`, `src/proxy.ts`, `src/app/admin/`, `src/components/admin/`, `src/lib/admin.ts`, `next.config.ts`, `playwright.config.ts`, `package.json`, `pnpm-lock.yaml`, `.env.example`, `tests/`, `README.md`, `docs/vithana/`.

## Part 05 evidence (2026-12-25)

| Command | Result |
| --- | --- |
| `eslint --max-warnings=0 .` | Pass, no warnings |
| `tsc --noEmit` | Pass |
| Unit tests | 50 passed |
| Integration tests | 53 passed |
| Browser tests | Production build passed, then 85 passed and 1 skipped (the Safari skip link, as in Part 03) |

The commands behind the `pnpm` scripts were run directly. Browser tests ran in a temporary copy without `.env`, because `pnpm dev` was open here. That run also held two temporary screenshot tests, since removed, and the screenshots were inspected.

The Blob adapter was tested with the real library, real upload permissions and real signature checks, but with the network replaced. The tests found and led to fixes for a malformed storage key that crashed instead of switching storage off, and an unexpected file path that answered 500 instead of 404. Dragging was tested with a mouse in Chromium; phones use the Earlier and Later buttons.

An administrator file address opened without a session answers 500, not 403. It reveals nothing.

Changed paths: `src/lib/{media,admin}.ts`, `src/server/{media/,admin/,models/asset.ts,env.ts,operations.ts,reports.ts}`, `src/app/api/`, `src/app/dev/media/`, `src/app/admin/(signed-in)/{media,gems}/`, `src/components/admin/media/`, `scripts/{fixtures,stand-ins}.ts`, `next.config.ts`, `playwright.config.ts`, `package.json`, `pnpm-lock.yaml`, `.env.example`, `tests/`, `README.md`, `docs/vithana/`.

## Part 06 evidence (2026-12-25)

| Command | Result |
| --- | --- |
| `eslint --max-warnings=0 .` | Pass, no warnings |
| `tsc --noEmit` | Pass |
| Unit tests | 54 passed |
| Integration tests | 70 passed |
| `next build` | Pass |
| Browser tests | 103 passed and 1 skipped (the Safari skip link, as in Part 03) |

The commands behind the `pnpm` scripts were run directly, in temporary copies without `.env`, because `pnpm dev` was open here. The final browser run was split into two groups with 3 and 2 workers. An earlier run with 4 workers each overloaded the computer, and two inventory tests timed out; they passed before and after, and now allow more time for the first compile.

The tests cover the full create, edit, publish, reserve, release and sell cycle, refused publication, stale saves, simultaneous changes, archived visibility, duplicates and categories. Screenshots of the list, editor, preview and category screens were inspected. They led to a fix for selects that Safari drew lower than 44 pixels. The Back button warning has no automated test.

`pnpm db:seed` now restores 32 made-up stones in 5 categories with drawn, labelled pictures. The command itself was not run against the owner's local database; the same function seeded the test databases.

Changed paths: `src/lib/{gem,gem-form,gem-input,money,admin}.ts`, `src/server/{action-result,catalogue-cache,indexes}.ts`, `src/server/models/{gem,inventory-event}.ts`, `src/server/admin/{gems,gem-views,categories,media}.ts`, `src/app/admin/(signed-in)/{gems,categories,media}/`, `src/components/admin/`, `src/components/gem/{gem-facts,status-label}.tsx`, `src/components/ui/{form,icon}.tsx`, `scripts/{db,fixtures}.ts`, `playwright.config.ts`, `tests/`, `README.md`, `src/server/README.md`, `docs/vithana/`.

## Part 07 evidence (2026-12-25)

| Command | Result |
| --- | --- |
| `eslint --max-warnings=0 .` | Pass, no warnings |
| `tsc --noEmit` | Pass |
| Unit tests | 57 passed |
| Integration tests | 76 passed |
| `next build` | Pass |
| Browser tests | 133 passed and 1 skipped (the Safari skip link, as in Part 03) |

The commands behind the `pnpm` scripts were run directly, in a temporary copy without `.env`, because `pnpm dev` was open here. The browser run also held two temporary screenshot tests, since removed. Home, list, available and reserved pages were inspected on desktop and phone sizes.

The browser tests cover VG-001, both currencies, a shared LKR address, reload, Back, two tabs, visitors with different choices, a browser without cookies, 404 and 308 answers, reserved and sold stones, and a missing database. Every drawn frame was checked during a currency change for mixed amounts or a wrong order. Hidden sold prices and independent price edits are covered by integration tests, not in a browser.

If the database is unreachable, a gem or catalogue page shows "Try again" but answers with status 200.

Changed paths: `src/lib/{currency,catalogue,site}.ts`, `src/server/{currency,gems}.ts`, `src/proxy.ts`, `src/app/(site)/`, `src/app/admin/(signed-in)/gems/[id]/preview/page.tsx`, `src/app/dev/components/page.dev.tsx`, `src/components/currency.tsx`, `src/components/gem/`, `src/components/site/site-shell.tsx`, `playwright.config.ts`, `tests/`, `README.md`, `src/server/README.md`, `docs/vithana/`.

## Pending external checks

- Vercel Blob: create both stores and work through the checklist in `docs/vithana/MEDIA.md`. The `BLOB_READ_WRITE_TOKEN` already in `.env` was not used or tested.

- Clerk development instance, as seen on 2026-12-25: sign-up is public, no second factor is enabled and MFA is not required. The owner must change these and set `CLERK_ADMIN_USER_ID`; see `docs/vithana/ADMIN-ACCESS.md`.
- Clerk, after that: sign in with a password and authenticator code, sign in with a backup code, sign out, and confirm that a second account is refused. Check too whether the first sign-in after MFA setup needs a repeat.
- Clerk production instance and keys, and a paid plan for MFA there (Parts 23 to 25).

- Atlas: connection, transactions and `pnpm db:indexes --from-env` are untested there. The `MONGODB_URI` in `.env` is a remote address without a database name, so the app would use `vithana`.

## Prerequisites to note

- pnpm is not installed globally on the build machine; checks ran through `npx pnpm@12.30.1`.
- MongoDB and Docker are not installed on the build machine. `pnpm db:start` and the integration tests download MongoDB once and then reuse it.
