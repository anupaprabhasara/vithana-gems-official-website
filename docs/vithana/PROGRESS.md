# Vithana Gems: progress

**Current state:** Parts 01 to 03 verified on 2026-12-25. The site has its final look, header and footer around a small home page. The shared components can be seen at `/dev/components` during development. No page reads the database yet. Atlas and other services have not been contacted. No real content yet.

**Next step:** Part 04, administrator sign-in (`/vithana next`).

## Checklist

- [x] 01 Create the full-stack project: **verified**
- [x] 02 Build the database and business rules: **verified**
- [x] 03 Design the storefront and navigation: **verified**
- [ ] 04 Secure the single administrator account
- [ ] 05 Implement photography and certificate management
- [ ] 06 Build the seller's inventory tools
- [ ] 07 Connect the public catalogue and currencies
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
- Visitors see only the wordmark in the header for now. Links, search and currency appear when `liveNavigation` in `src/lib/site.ts` turns them on.
- The component preview is a development-only route, so its browser tests run against `next dev`; the rest run against the production build.
- Mongoose 9.13.6. Local and test MongoDB is 8.0.16, run by `mongodb-memory-server-core` as a one-member replica set.
- Prices are whole minor units (cents); carats and millimetres are whole thousandths. Input with too many decimals or with commas is refused, never rounded.
- Origin, natural and untreated claims are public only with recorded private evidence. Treated and synthetic are always disclosed. Changing a claim discards its old evidence.
- A lab and report number are public only while an approved certificate file is attached.
- Retired gem slugs point to the gem itself, so redirects cannot chain or loop, and no other gem can take them.
- `revision` on each record guards against overwriting someone else's edit.

## Notes for later parts

- Part 05: demo photos are approved records without a public address, so public galleries are empty until local media exists.
- Part 06: publish, archive and stock changes have no service yet. `publicationProblems` in `src/server/gems.ts` is the shared publication check. VG-001 to VG-007 are already seeded.
- Part 07: turn on `gems` and `currency` in `liveNavigation`. `CurrencyProvider` holds the choice in memory only; saving it and reading the store default are still to do.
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

## Pending external checks

- Atlas: connection, transactions and `pnpm db:indexes --from-env` are untested there. The `MONGODB_URI` in `.env` is a remote address without a database name, so the app would use `vithana`.

## Prerequisites to note

- pnpm is not installed globally on the build machine; checks ran through `npx pnpm@12.30.1`.
- MongoDB and Docker are not installed on the build machine. `pnpm db:start` and the integration tests download MongoDB once and then reuse it.
