# Vithana Gems: progress

**Current state:** Part 01 verified on 2026-12-25. The app runs locally with a small home page, error pages and separate check suites. No database, services or real content yet.

**Next step:** Part 02, database and business rules (`/vithana next`).

## Checklist

- [x] 01 Create the full-stack project: **verified**
- [ ] 02 Build the database and business rules
- [ ] 03 Design the storefront and navigation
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
- Colours on the current home page are placeholders for Part 03.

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

## Pending external checks

- None for Part 01. No service accounts are connected.

## Prerequisites to note

- pnpm is not installed globally on the build machine; checks ran through `npx pnpm@12.30.1`.
- The folder is not a Git repository yet. One is needed before the release-candidate and CI work.
- Neither MongoDB nor Docker is installed on the build machine. Part 02 needs a local test database.
