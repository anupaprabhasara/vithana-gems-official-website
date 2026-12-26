# Vithana Gems: progress

**Current state:** All 26 parts have been worked on. Parts 01 to 23 and 26 are done; 24 (preview) and 25 (release) wait for the owner. The owner's guide is `OWNER-GUIDE.md`, the maintainer's `OPERATIONS.md`, and `INVENTORY.md` lists every requirement with its route and proof. The site is built, and the release candidate of Part 24 is ready to try on this computer with `pnpm demo` and `ACCEPTANCE.md`. Nobody has accepted it yet. **An empty, unapproved copy is already public at `www.vithanagems.com`: a Vercel project deploys pushes to `main` (found in Part 25, see `RELEASE.md`).** No private preview exists. Parts 01 to 09 were simplified on 2026-12-25 at the owner's request: the stack is Next.js, MongoDB and one private Vercel Blob store. Clerk, Resend and Vercel Schedules are gone. Visitors browse `/gems` in USD or LKR, ask for a quotation on an available stone and write at `/contact`; the page gives them a reference. The site sends no email, so every admin page shows the number of new requests, and the seller works on them at `/admin/enquiries`. The first sales demo passes as an automated test. The home page shows one large photograph, the categories, featured and newest stones, banners, the owner's story and a testimonial, each only when there is something to show. At `/gems` visitors search by ID, name or category, combine filters, see counts and choose an order; every choice is in the address. A stone's page has a gallery with a zooming full-screen view, a short panel with the price and the request button, and up to four similar stones. Visitors keep a wishlist at `/wishlist` and compare up to four stones at `/compare`, in their own browser and without an account. The administrator edits texts, links, banners and contact details at `/admin/content` (draft, preview, publish, withdraw, restore) and the shop choices at `/admin/settings`. At `/admin/imports` the administrator downloads stones as Excel or CSV, uploads changes, reviews every one before it is saved, and can undo a finished import. The overview shows new and due enquiries, stock, drafts to finish and recent changes, and `/admin/reports` shows views, quotations, answer times and page speed from our own private totals. Search engines and link previews get one address, title, description and picture for each page, and a sitemap that follows what is published. At `/admin/privacy` and on each request the administrator removes buyers' details for good, and `pnpm db:backup` copies the database and files (`RECOVERY.md`). Every answer carries security headers (`SECURITY.md`). All tests run in Chromium, Firefox and WebKit from a clean copy, and a GitHub workflow repeats them after each push; look at its first complete result (`QA.md`). Sign-in is set up on the development computer (see `docs/vithana/ADMIN-ACCESS.md`). A launch checklist (`LAUNCH.md`), an intake sheet (`INTAKE.md`), a stone template and `pnpm config:check` are ready. No real content yet, and no host approved.

**Next step:** the owner tries the online trial, which is filled and starts with `pnpm trial` (`TRIAL.md`), and decides whether the public copy stays open and stops automatic releases (`RELEASE.md`, "Decide first"). Until the second is done **do not push to `main`** without treating it as a release. Then the owner tries the candidate with `ACCEPTANCE.md`, approves the host and fills in `INTAKE.md`. The release itself follows `RELEASE.md`. No part is left to build: `/vithana status` shows what is open, and `/vithana 25` takes up the release once the owner has authorised it.

**Pre-release audit:** All eight phases are done: the baseline, the code and business rules, the backend and security, the screens on every size, speed and search engines, the logo and pictures, and sample data for every collection. Every file was read. Two medium and 30 low problems were found and corrected; nothing critical or high. The owner approved the logo "The Setting" on 2026-12-26 (`LOGO.md`); a search for similar trademarks is still open. The verdict is **ready with conditions**: the code is ready for a private preview, and what is missing for a launch is the owner's. All of it is on the branch `audit/phase-1-baseline`, not on `main`. Findings, proof of each rule, open points and the list of files are in `AUDIT.md`.

## Checklist

- [x] 01 Create the full-stack project: **verified**
- [x] 02 Build the database and business rules: **verified**
- [x] 03 Design the storefront and navigation: **verified**
- [x] 04 Secure the single administrator account: **verified** locally, with built-in sign-in
- [x] 05 Implement photography and certificate management: **verified** locally; the real Blob store is a pending external check
- [x] 06 Build the seller's inventory tools: **verified** locally
- [x] 07 Connect the public catalogue and currencies: **verified** locally
- [x] 08 Build quotation and contact forms: **verified** locally
- [x] 09 Confirm requests without email: **verified** locally
- [x] 10 Complete the enquiry inbox and first sales demo: **verified** locally
- [x] 11 Give the seller control over site content: **verified** locally
- [x] 12 Create the premium home page: **verified** locally
- [x] 13 Finish search, filtering and sorting: **verified** locally
- [x] 14 Polish gem detail, zoom and recommendations: **verified** locally
- [x] 15 Add guest wishlists and comparison: **verified** locally
- [x] 16 Complete the company and buyer information pages: **verified** locally; the real texts are the owner's (`CONTENT.md`)
- [x] 17 Build safe spreadsheet catalogue transfers: **verified** locally
- [x] 18 Build dashboard reporting and follow-up views: **verified** locally
- [x] 19 Set up SEO and link sharing: **verified** locally; search tools and real link previews wait for release
- [x] 20 Refine responsive design, motion and accessibility: **verified** locally; real devices, screen readers and field speed wait
- [x] 21 Review security, privacy and recovery: **verified** locally; a backup of the real services, the host's network addresses and the retention period wait
- [x] 22 Automate end-to-end tests and continuous integration: **verified**, locally and on GitHub
- [x] 23 Prepare real content and configuration: **verified** locally; the host, the accounts and all real content wait for the owner
- [ ] 24 Prepare a release candidate and client preview: **partial**. The candidate is verified locally; the online preview waits for an approved host, accounts and the owner's yes
- [ ] 25 Launch the approved production release: **PENDING (blocked)**. Preflight, checklist and rollback are in `RELEASE.md`; sign-off, authorisation, live setup and content are missing
- [x] 26 Deliver the owner guide and operating checklist: **verified** locally; the calendar in `OPERATIONS.md` starts with the approved release

## Decisions

- Next.js 16.5.3, React 19.3.1, Tailwind CSS 4.3.5, pnpm 12.30.1. Built on Node 26 (LTS until 2029); Node 24 or newer is accepted. Exact versions are in `pnpm-lock.yaml`.
- TypeScript 6.0.3, not 7: `typescript-eslint` supports versions below 6.1 only.
- ESLint 10, as selected by the official scaffold. Three bundled plugins (import, jsx-a11y, react) have not declared ESLint 10 support, so pnpm prints a peer warning. Lint runs without errors.
- Cache Components and Partial Prefetching are on, following the scaffold defaults.
- Header links and search follow `liveNavigation` in `src/lib/site.ts`, and the owner's pages also need to be published.
- The component preview is a development-only route, so its browser tests run against `next dev`; the rest run against the production build.
- Mongoose 9.13.6. Local and test MongoDB is 8.0.16, run by `mongodb-memory-server-core` as a one-member replica set.
- Prices are whole minor units (cents); carats and millimetres are whole thousandths. Input with too many decimals or with commas is refused, never rounded.
- Origin, natural and untreated claims are public only with recorded private evidence. Treated and synthetic are always disclosed. Changing a claim discards its old evidence.
- A lab and report number are public only while an approved certificate file is attached.
- Retired gem slugs point to the gem itself, so redirects cannot chain or loop, and no other gem can take them.
- `revision` on each record guards against overwriting someone else's edit.
- Owner decision, 2026-12-25: no outside services but MongoDB and, by a later decision the same day, Vercel Blob for files. Any other needs a reason and the owner's approval first. Hosting is still to be chosen; no code depends on a particular host.
- Sign-in uses only Node.js crypto and MongoDB: a generated password (scrypt hash in the environment) and an authenticator code (RFC 6238). Sessions last 12 hours and are stored as hashes. Details: `docs/vithana/ADMIN-ACCESS.md`.
- The authenticator code was kept because sign-in already required a second factor. There are no backup codes: whoever controls the hosting settings runs `pnpm admin:setup` again.
- Every refusal leads to `/admin/sign-in`, which explains it. The redirect may be streamed with status 200; the response holds no private data.
- `createGem` and `updateGem` moved to `src/server/admin/gems.ts` and now require the administrator.
- Files live in one private Vercel Blob store (`@vercel/blob` 3.0.1, `BLOB_PRIVATE_READ_WRITE_TOKEN`). No public store and no completion callback: `/photos/` serves approved photographs, and the browser starts the check. `sharp` 0.35.6 checks and redraws images.
- With a database on this computer, files are kept in it and Blob is never used. The choice depends only on the database address, so demo data and tests cannot reach the real store.
- Only `/photos/` addresses may be resized by `next/image`. A private report could otherwise have stayed in its cache after withdrawal.
- Visitors only receive images that the server has redrawn. The visitor copy of a report must be an image, because covered text in a PDF can still be read. PDF originals stay private.
- Files are not scanned for viruses, and the screens say so.
- The administrator guard also calls `io()`. Without it, Next.js logged prerender errors for database reads on `/admin`, which Part 04 had not noticed.
- Gems are never deleted, only archived. An archived gem is locked until it is restored as a draft.
- Every change to a saved gem goes through `revise` in `src/server/admin/gems.ts`, which repeats all rules. Prices, stock and publication are logged in `inventoryevents` in the same transaction.
- Leaving Sold needs a reason and a confirmation. Stock and publication cannot be set by an ordinary edit.
- A category in use cannot be deleted, and one with published listings cannot be hidden.
- A duplicate copies details and prices, but no photographs, report or evidence.
- The editor sends only edited fields. After a conflict it shows before, saved and own values, and saves nothing until the administrator chooses.
- Browsers without the Navigation API do not ask before the Back button discards work; links, reload and closing the tab always ask.
- Currency: a valid `?currency=` wins, then the visitor's `currency` cookie (one year, holds only the code), then the store default. The server reads it for each request, and the choice is never part of a page prepared in advance.
- Changing currency updates amounts and price order in one step, and removes the price limits and the place in the list from the address. Another open tab follows when it is next used.
- With Cache Components, Next.js sends status 200 before a page looks anything up. `src/proxy.ts` therefore answers missing gems (404) and retired addresses (308) for page loads, at the cost of one small database read.
- Public gem reads are not cached, so availability is always current.
- When sold prices are hidden, sold stones come last in price order, because their place would give the price away.
- Quotation requests and general messages share one `enquiries` collection. Their references are random (`Q-` and `M-`), so they reveal nothing about other requests.
- A request saves the price on show and the stone's public facts, and adds one to the gem's private `quotationCount`. That write makes a simultaneous sale or price edit conflict, so one of the two retries.
- Only a change of the price on show, or of availability, stops a request. A typed offer is cleared when the currency or the listed price changes, with a notice.
- The browser keeps one key for each distinct request. An identical repeat gets the first answer, even after a sale or beyond the hourly limit.
- Hourly limits: 20 requests from one network address and 10 for one email address. Counts are in MongoDB under a hash and are deleted after the hour. Part 21 should review the numbers.
- A filled spam trap is refused openly instead of pretending success, because automatic form fillers can trigger it for real people.
- Phone numbers need a country code. Offers may contain correct thousands commas.
- An enquiry may move to any later status and back to correct a mistake, but never to New. The history keeps every step. Won, Lost and Closed clear the follow-up date; a new one may be set.
- The first-answer time is set once, by Contacted, Quoted, Won or Replied. Lost and Closed alone do not count as an answer.
- Won never sells the stone. A second, confirmed button does, through the ordinary `changeStock`.
- Notes are only added, so they need no revision. Status and follow-up changes do.
- Inbox search covers references, gems and subjects, not names or emails, because a search stands in the address and hosts log addresses.
- `getAdminAccess` calls `io()` first. Before, the session check logged prerender errors on admin pages, and a handler without parameters failed the build.
- Site content is one record per item, with the draft and the public copy apart. FAQ entries, testimonials and banners belong to one item each, so order and visibility are published together.
- Every step adds a full version to `contentversions`. The author is always "Administrator", because there is one account. Restoring fills the draft only.
- Texts are plain text in fixed sections. Markup is refused rather than cleaned. Links may be pages of this site, `https`, `mailto` or `tel`; links to our own pages that do not work yet are left out for visitors.
- Publishing needs a tick that the text was checked and approved. Nothing is published by default. A short standard version stands in on the home, catalogue and contact pages, in the navigation and in the footer.
- A testimonial needs proof, permission for the words and separate permission for name and place. The public projection checks this again.
- Header and footer links are read for each request, so a change shows at once. Until they arrive the header keeps their place empty.
- Featured stones follow the published list. Without one, available stones ticked as featured are shown.
- The name "Vithana Gems" stays in the code. The logo is "The Setting", approved by the owner on 2026-12-26 (`LOGO.md`).
- Product range: a category can be marked as holding other products. Under "cut and polished gems only" nothing new may be published there; public listings stay and can be edited. Unpublishing one and publishing it again counts as new.
- A setting's confirmation is a date beside the choice. Changing the choice clears it.
- Home page: the first photograph and first text of the owner's page open it, the rest is the story. No new field was needed. Without a photograph, the first featured or newest available stone stands in, named and priced.
- No stone appears twice on the home page. Newest arrivals therefore leaves out stones already shown above it.
- A content link to a stone is left out while that stone is not listed. A sold stone keeps its page and its link.
- Categories without a published stone are not offered. An unknown category explains itself instead of showing everything, and a renamed one leads to its new address.
- Catalogue pages are linked by a cursor: the group, sort value and `_id` of the last stone. A new listing neither repeats nor hides a stone. Old `?page=` addresses open the first page.
- An address with a price limit, or a later page in price order, names its currency. Such an address wins over the visitor's earlier choice, also after Back.
- Search order: the stone with exactly this ID, names that start with the words, names that hold them all, then name and category together; newest first within each. A word matches the start of a word, whatever its case, accents or punctuation. Part of an ID finds nothing.
- Values of one filter add up; different filters narrow each other. Each count leaves out its own filter, so it shows what another value would add. "Blue" and "blue" are one choice.
- A stone without a visible price is in no price range and comes last in price order. With hidden sold prices that covers sold stones, so limits, counts and cursors cannot give a price away.
- Unproven origin, natural and untreated claims are neither found nor counted.
- Price limits in the wrong order are exchanged. Values that make no sense are ignored in an address and refused in the form.
- Similar stones: the same type, then colour, then category, then the smallest difference in weight and price together, then the newest. They stand on every stone's page. The ranking reads the public form of the stone, so a hidden sold price cannot take part.
- An enlarged photograph is a larger picture in a scrolling stage, so the browser itself pans by finger, wheel and trackpad. The full visitor copy (up to 2560 pixels) is loaded only on zooming.
- Going back while the full screen is open leaves the page, as with the menu and the filters.
- On small screens the request button waits at the bottom of the screen and has its own place after the facts, so there is one button and nothing stays covered. On very low screens it stays in its place.
- A report that cannot be opened answers 404 or 503 with a small readable page, because it opens in a tab of its own.
- No index was added for the filters. On 5,000 synthetic stones every page came straight from an existing index; counts read all published stones in about 20 to 65 ms. Look again if stock ever passes some 20,000.
- The wishlist (up to 60 stones) and the comparison (up to 4) are in the browser's local storage under `vithana-wishlist` and `vithana-compare`, with a version and stone IDs only. Damaged entries are dropped. If storage is refused, the lists last until a reload, and the page says so.
- Every change starts from what is stored at that moment, so two open tabs do not overwrite each other.
- `/api/gems?references=` gives the current public form of up to 60 stones. A draft, an archived stone and an unknown ID all look the same: not listed.
- One removal can be undone. Clearing the wishlist asks first; clearing the comparison does not.
- `?request=quotation` on a stone's page opens the form at once. The comparison links to it for available stones.
- On small phones the header has no room for Compare. A link appears beside the stone just chosen, and Compare is in the menu and on the wishlist page.
- The eight pages with the owner's own texts exist only while they are published. Otherwise the address answers 404 and every link to it, also inside texts, is left out. When the published pages cannot be read, only the standard pages are linked.
- Suggested drafts exist for the Buying Guide, Authenticity, FAQ and Privacy. They say only what the site does and what a named reference supports, and are marked until changed. Our Story, Shipping and Returns and Terms have none, because only the owner knows the facts.
- "Last updated" on a policy is the day of its last publication in Sri Lanka, also when the text did not change.
- The list of missing items checks what is published, not whether it is true or legally sufficient.
- Owner decision, 2026-12-25: `hucre` 1.4.0 (MIT, no dependencies of its own) reads and writes Excel files. CSV uses our own small reader, which knows line numbers.
- A spreadsheet goes to our server in one request of up to 3 MB and 1,000 stones, which suits any host. The file is kept in the file store under `imports/`, the reviewed lines in `transfers` and `transferrows`.
- Only the stored lines are applied, never the file again. Each line and its result are saved in one transaction, so an interrupted import goes on without repeating a line.
- An import with a wrong or outdated line cannot be confirmed at all. A stone changed between confirmation and its turn is left alone and reported.
- Blank keeps a value and `[clear]` empties it. The `revision` column refuses an outdated export. Publication cannot be changed by a file, and neither can evidence, the web address or a sale that was recorded.
- Export, review and undo all use the same text form of a stone (`toCells`). Private evidence has no column.
- Undoing is reviewed and applied like an import. It leaves alone every stone changed since, and moves added stones to the archive, because gems are never deleted.
- Workbooks are unpacked once under a limit of 40 MB before the parser sees them. Formulas, macros, embedded files, links to other workbooks and passwords are refused.
- Views and page speed are one collection, `dailycounts`: a total for each day, source, kind and key. There is no record of a visit and no identifier. The browser may send only a stone's ID, a category's address, or the name and rating of a speed measure.
- A view is one opening of a page, not a person. A category view is choosing it in the catalogue; filtering within it does not count again.
- Live totals need a production build, a database elsewhere and the host `vithanagems.com` or `www.vithanagems.com`. Everything else is a test, and the reports page says so. No setting is needed.
- Not counted: a browser with the administrator's session, known programs, and browsers that send Do Not Track or Global Privacy Control. More than 600 reports an hour from one network address are ignored; that address stays in the server's memory only.
- Speed keeps only how many readings were good, need improvement or poor, for LCP, INP and CLS. At least 75% good is the usual pass mark. The first value for a page counts, and links inside the site are left out, because only some browsers measure them.
- Won, lost, status and answer times describe the requests received in the chosen days as they stand now. Quotations per 100 views leaves out requests from before views were counted.
- The time to the first answer ends at `firstContactAt`. Its middle value comes from MongoDB's `$median`.
- Search: the rules and their reasons are in `docs/vithana/SEO.md`. Stones and categories have no search fields of their own; their names, descriptions and photographs serve.
- No price or offer is in structured data, because the seller answers with a quotation. Google therefore shows no product results for stones. The owner may revisit this.
- "noindex" depends on the host name alone, set in `next.config.ts`. `robots.txt` blocks nothing, so that "noindex" can be read.
- The sitemap gives no dates: a stone's record also changes with each quotation request, which is private.
- A report covers at most 366 days, and MongoDB does the adding up.
- On screens below 1024 pixels the orders of the catalogue are behind one button beside the filters. It is a plain disclosure and works without a script. The number of stones and the active filters share one line, so a first filter does not push the stones down.
- `axe-core` 4.14.1 (development only, MPL 2.0) was added for automatic accessibility tests. It was already installed as part of the linter and never reaches visitors.
- Scroll padding, not scroll margins, keeps fields clear of the bars at the bottom, because in a text area the browser scrolls to the caret and ignores margins.
- Security headers are fixed text in `next.config.ts`. A policy with nonces does not work with pages prepared in advance, so inline scripts stay allowed. Only `/admin` pages may send to Vercel Blob.
- `next dev` no longer prints the arguments of server actions, because the sign-in password was among them.
- `/api/admin` answers 401 when there is no session cookie at all. This decides nothing about access. A false or expired cookie also gets 401, from `adminRoute`.
- Personal details are blanked, not deleted with the whole request: stone, prices, status and dates stay for the reports. The status can still change afterwards; notes and follow-ups cannot be added.
- Retention is a fifth setting (`enquiryRetention`, default: keep). It is only a trial run until the owner confirms it, and even then a person presses the button. There is no timer. It counts from the last change and leaves out requests with a follow-up still to come.
- Removals are recorded in `privacyevents` with a reference and one of three fixed reasons, never free text.
- Earlier versions of the testimonials can be deleted all together. Imported files and reviews hold stones only and are kept, because undoing needs them. Daily totals are kept.
- The hourly limits stay as they were (20 and 10 for forms, 10 and 20 for sign-in). A limit for all visitors together was left out, because one person could then close the form or the sign-in for everyone.
- Backups are our own small script, because some database plans have none and none covers the files. A restore refuses any database that holds records.
- Part 22: no test is retried, and none may be flaky. Browsers that share a database get a stone each through `ownStone`.
- The GitHub repository is public, so its workflow uses no secret and keeps no browser traces, only pictures of failed tests for seven days.
- The large-stock test fails on wrong pages, scans without an index and too many connections, never on time, because time depends on the computer.

- Part 23: Vercel Pro is recommended as host, not approved. Reasons, prices and sources are in `LAUNCH.md`.
- `pnpm config:check` uses the site's own rules for each setting, reads only, and never prints a value. Preview and live settings are read from `.env.preview.private` and `.env.live.private`, which Next.js does not load.
- Local, preview and live each get their own database, file store and sign-in. The check refuses shared ones, demo records and a database user with more than `readWrite` on one database.
- The list of missing content moved to `src/server/content.ts`, so that the check can use it. The admin page still asks for the administrator first.

## Notes for later parts

- The suggested privacy text describes the counting. No consent banner exists, because nothing is stored in the browser for it; let legal advice confirm that.
- Part 23: check on the chosen host that the `host` header is the public address, or live views will be counted as tests and **the whole site will ask search engines not to list it**. Enquiries have no live or test mark, so remove trial requests from the real database before launch, and give previews a database of their own.
- Admin route handlers go under `src/app/api/admin`, where the proxy marks answers as private.
- If a public read is ever cached: tag it with `cacheTag(CATALOGUE_TAG)` from `src/server/catalogue-cache.ts`. All administrator actions already refresh that tag through `attempt`; nothing is cached yet, so this is untested end to end.
- `GemDetail` in `src/components/gem` draws a stone for visitors and for the admin preview. Its children follow the price.
- Every component that calls `useCurrency` needs a Suspense boundary.
- Existing databases need `pnpm db:indexes` again since Part 21 (record of removals), Part 18 (daily totals), Part 17 (imports) and Part 10 (two inbox indexes), and once for enquiries, limits, files and sign-in sessions. A local demo database also needs `pnpm db:seed`, because its old pictures were in a folder.
- Any other panel for small screens can use `Drawer` in `src/components/ui/drawer.tsx`, as the menu and the filters do.
- `findSimilarGems` ranks every available stone in the database for each page view. Look again if stock ever passes some 20,000.
- Part 23: check on the chosen host that visitors cannot make up `x-forwarded-for`, because the hourly limits for one address rely on it (`SECURITY.md`).

## Awaiting owner confirmation

Tick each at `/admin/settings` once decided. Defaults are in `src/lib/settings.ts`: individual cut and polished gems; USD first; phone or WhatsApp required; last listed price visible on sold gems; buyers' details kept until removed by hand.

> The evidence for Parts 04, 05, 08 and 09 describes the first version of that work, which used Clerk, Vercel Blob and Resend. "Simplification evidence" below replaces it.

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

## Part 08 evidence (2026-12-25)

| Command | Result |
| --- | --- |
| `eslint --max-warnings=0 .` | Pass, no warnings |
| `tsc --noEmit` | Pass |
| Unit tests | 82 passed |
| Integration tests | 97 passed |
| `next build` | Pass |
| Browser tests | 155 of 156 passed and 1 skipped (the Safari skip link, as in Part 03), over two runs |

All checks ran in a temporary copy without `.env`, because `pnpm dev` was open here. The full browser run had one failure: a new test sold a demo stone while the dashboard test was counting stock. The enquiry tests now wait for the admin tests; those two groups were then run again and all 78 passed. An earlier run found a real fault, since fixed: correcting one field moved the focus to the next wrong one.

Covered: no offer, optional phone, international numbers, currency changes, retry after a lost answer, simultaneous clicks, unavailable stones, a stale price, a sale and a price edit during saving, a repeat after the sale, general messages, limits, foreign origins and database failure.

Changed paths: `src/lib/{countries,enquiry,site}.ts`, `src/server/{enquiries,enquiry-request,rate-limit,indexes}.ts`, `src/server/models/{enquiry,mail-task,rate-count,gem}.ts`, `src/app/api/{quotations,contact}/`, `src/app/(site)/{contact,gems/[slug]}/`, `src/components/enquiry/`, `playwright.config.ts`, `tests/`, `README.md`, `src/server/README.md`, `docs/vithana/`.

## Part 09 evidence (2026-12-25)

| Command | Result |
| --- | --- |
| `eslint --max-warnings=0 .` | Pass, no warnings |
| `tsc --noEmit` | Pass |
| Unit tests | 85 passed |
| Integration tests | 113 passed |
| `next build` | Pass |
| Browser tests | Full run: 157 passed, 2 failed, 1 skipped (the Safari skip link, as in Part 03). The 32 development-server tests, which include both failures, then passed in a run of their own |

All checks ran in a temporary copy without `.env`, because `pnpm dev` was open here. The two failures, and one timeout in an earlier full run, were three different Part 06 inventory tests. Each waits for a page that the development server is still compiling, and the computer was overloaded at the time (load about 13 on 8 cores). None failed in a separate run, so load is the likely cause, not a proven one. No full run was free of failures; Part 22 should make these tests steadier, for example by running them after the others.

Resend was replaced by a stand-in written from its documentation, so its real behaviour is untested. Covered: amounts and escaped input, both emails once under simultaneous workers, one failure of two, a lost answer, a stopped worker, an expired key with and without a sent email, limited attempts, an outage with the enquiry still visible, previews, missing settings, repeated, late, forged and old delivery reports, and unauthorised calls of the scheduled task. The tests led to a fix: a repeated email had its fields in another order, which Resend could refuse as a different message.

Screenshots of both alerts, the list and an enquiry were inspected on desktop and phone sizes. No real mail program was tested.

Changed paths: `src/server/mail/`, `src/server/models/{mail-task,mail-event}.ts`, `src/server/{env,indexes,enquiry-request}.ts`, `src/server/admin/enquiries.ts`, `src/app/api/{mail,tasks}/`, `src/app/admin/(signed-in)/enquiries/`, `src/lib/{admin,time}.ts`, `vercel.json`, `.env.example`, `tests/`, `README.md`, `src/server/README.md`, `docs/vithana/`.

## Simplification evidence (2026-12-25)

| Command | Result |
| --- | --- |
| `eslint --max-warnings=0 .` | Pass, no warnings |
| `tsc --noEmit` | Pass |
| Unit tests | 85 passed |
| Integration tests | 95 passed |
| `next build` | Pass |
| Browser tests | All 154 accounted for over two runs: 153 passed and 1 skipped (the Safari skip link, as in Part 03) |

All checks ran in a temporary copy without `.env`, because `pnpm dev` was open here. The first browser run had 129 passes and two failures, both of the new sign-in test, which did not wait for an answer; 22 enquiry tests wait for the admin tests and did not run. After the test was corrected, all 76 admin and enquiry tests passed in a second run on the same build.

Covered: sign-in and sign-out through the real form in Chromium and WebKit, wrong, late and repeated codes, attempt limits, expired and ended sessions, changed credentials, uploads in parts, withdrawal, and photographs resized by the production build. The sign-in, gem and media screens were inspected. A real authenticator app, Atlas and a real host were not tested.

Removed: `@clerk/nextjs`, `@vercel/blob`, `vercel.json`, `.vercelignore`, `src/server/mail/`, `src/app/api/{mail,tasks,media}/`, `src/app/dev/media/`, the mail models, both storage adapters, `docs/vithana/EMAIL.md` and eleven environment variables. Added: `src/server/admin/credentials.ts`, `src/server/photos.ts`, `src/server/models/{admin-session,file-chunk}.ts`, `src/app/photos/`, `scripts/admin-setup.ts`. The prompt pack, `AGENTS.md`, `README.md` and `docs/vithana/` follow the same rules.

## Vercel Blob evidence (2026-12-25)

The owner approved Vercel Blob for files after the simplification above, which had moved them into MongoDB.

| Command | Result |
| --- | --- |
| `eslint --max-warnings=0 .` and `tsc --noEmit` | Pass |
| Unit and integration tests | 187 passed |
| `next build` | Pass |
| Browser tests | 153 passed and 1 skipped (the Safari skip link), in one run |

All checks ran in a temporary copy without `.env`. The real library was tested with the network replaced; the browser tests used the local database for files, so the direct upload from a browser to Blob is untested.

Changed paths: `src/server/media/{storage,blob-files,database-files}.ts`, `src/server/{env,admin/media}.ts`, `src/lib/media.ts`, `src/components/admin/media/{send-file,uploader}.ts*`, the upload, photo and report routes, `package.json`, `pnpm-lock.yaml`, `.env.example`, `tests/`, the prompt pack, `AGENTS.md`, `README.md`, `docs/vithana/`.

## Part 10 evidence (2026-12-25)

| Command | Result |
| --- | --- |
| `eslint --max-warnings=0 .` | Pass, no warnings |
| `tsc --noEmit` | Pass |
| Unit and integration tests | 199 passed |
| `next build` | Pass |
| Browser tests | 154 passed and 1 skipped (the Safari skip link), in one run |

All checks ran in a temporary copy without `.env`, because `pnpm dev` was open here. `tests/e2e/demo.spec.ts` plays the first sale against the production build and a temporary database: VG-001 published at USD 850 and LKR 265,000, an offer of LKR 250,000 sent twice from a phone-sized WebKit, one record, one reference and one new item, a new LKR price with the old amounts intact, Contacted, Won, Sold, the page still visible without its form, a new request refused with 409, and a general message.

An earlier full run had one failure, the demo itself: the test noted an address before the page had changed. The first build failed on the new count handler, and the logs showed prerender errors from the Part 04 session check. Moving `io()` fixed both; the final run logged none. Screenshots of the overview, list and enquiry were inspected.

Changed paths: `src/lib/{enquiry,inbox,time}.ts`, `src/server/admin/{access,enquiries,inbox}.ts`, `src/server/models/enquiry.ts`, `src/server/README.md`, `src/app/admin/(signed-in)/{page.tsx,enquiries/}`, `src/app/api/admin/enquiries/new/`, `src/components/admin/{admin-shell.tsx,enquiries/}`, `playwright.config.ts`, `tests/`, `README.md`, `docs/vithana/PROGRESS.md`.

## Part 11 evidence (2026-12-25)

| Command | Result |
| --- | --- |
| `eslint --max-warnings=0 .` | Pass, no warnings |
| `tsc --noEmit` | Pass |
| Unit and integration tests | 217 passed |
| `next build` | Pass |
| Browser tests | 162 passed and 1 skipped (the Safari skip link), over two runs on the same build |

All checks ran in a temporary copy without `.env`, because `pnpm dev` was open here. The last full browser run had 154 passes and one failure, in the new content test, which looked for a wrong button name; 7 tests after it did not run. With the tests corrected, all 8 content tests passed in a run of their own. An earlier full run had one failure of the sign-in test in WebKit. It uses the previous authenticator code, which probably expired while the form was filled; the test now waits when the half minute is nearly over, and passed.

Covered: draft to publication, restoring, withdrawal, simultaneous and stale edits, hidden testimonials and private notes, markup and unsafe addresses, unapproved and withdrawn photographs, featured stones, and all four settings, including a visitor's own currency and a hidden sold price that is absent from the page source. Screens were checked for overflow at 320, 768 and 1280 pixels, and four screenshots were inspected. The new admin screens were tested in Chromium only.

Changed paths: `src/lib/{content,site,settings,admin,gem-input,media}.ts`, `src/server/{content,public-content,gems,indexes}.ts`, `src/server/admin/{content,settings,categories,gems,gem-views,media}.ts`, `src/server/models/{content,category,store-settings}.ts`, `src/app/(site)/{page,contact/page,gems/page}.tsx`, `src/app/admin/(signed-in)/{content,settings,categories,media}/`, `src/components/{content,site}/`, `src/components/admin/{content/,settings-form.tsx,category-manager.tsx}`, `playwright.config.ts`, `tests/`, `README.md`, `src/server/README.md`, `docs/vithana/`.

## Part 12 evidence (2026-12-25)

| Command | Result |
| --- | --- |
| `eslint --max-warnings=0 src tests scripts` | Pass, no warnings |
| `tsc --noEmit` | Pass |
| Unit and integration tests | 225 passed |
| `next build` | Pass |
| Browser tests | 183 passed and 1 skipped (the Safari skip link), in one run |

All checks ran in a temporary copy without `.env.local`, because `pnpm dev` was open here. An earlier full run had one failure, in the new stock test: earlier tests had sold most featured stones, so the section was rightly left out. The test now sets its own stock.

Before: a headline on white, a button and four equal cards. After: the headline on navy beside one large photograph, then categories, featured stones, newest stones and "Before you buy". Screenshots were taken at 320, 390, 768, 1024 and 1440 pixels before and after, and most were inspected. They led to fixes for a strip below the photograph on tablets and a badly broken headline at 320 pixels. Made-up owner content (photograph, story, banner, testimonial), a dark photograph and the page without a database were inspected as well. The screenshots are not kept in the project.

Covered: every link on the page, categories with order and currency, unknown categories, no stone shown twice, the header while scrolling and by keyboard, a banner link whose stone is unpublished, a withdrawn banner, and featured and leading stones that are sold or reserved. Renamed categories are tested against the database, not in a browser. Real photographs were not available.

Changed paths: `src/app/(site)/{page,gems/page}.tsx`, `src/app/globals.css`, `src/app/admin/(signed-in)/content/[key]/preview/page.tsx`, `src/components/home/`, `src/components/{content,gem,site,ui}/`, `src/lib/{catalogue,content,site}.ts`, `src/server/{content,gems,public-content}.ts`, `src/server/admin/content.ts`, `playwright.config.ts`, `tests/`, `docs/vithana/`.

## Part 13 evidence (2026-12-25)

| Command | Result |
| --- | --- |
| `eslint --max-warnings=0 .` | Pass, no warnings |
| `tsc --noEmit` | Pass |
| Unit and integration tests | 242 passed |
| `next build` | Pass |
| Browser tests | 206 passed and 2 skipped, in one run |

All checks ran in a temporary copy without `.env.local`, because `pnpm dev` was open here. The skipped tests are the Safari skip link, as in Part 03, and the filter drawer on wide screens, where there is none; it passes on the phone size. One type check failed because the build was replacing generated files at the same time; run alone it passed.

Covered: equal sort values forwards and back, a listing published between two pages, forged cursors, invalid and reversed limits, special characters, drafts, claims without evidence, hidden sold prices in limits, counts and cursors, every count against its filter, the desktop search, and the phone journey of filtering, opening a stone, going back and changing currency. Pages were checked for overflow at 320, 768, 1024 and 1440 pixels, and five screenshots were inspected. They and the tests led to a fix for long search words that ran off the page.

Query plans were read on 5,000 synthetic stones in a throwaway database; the script is not kept.

Changed paths: `src/lib/{catalogue,currency,enquiry,money,site}.ts`, `src/server/{catalogue,gems}.ts`, `src/server/README.md`, `src/app/(site)/gems/page.tsx`, `src/app/dev/components/preview.tsx`, `src/components/{catalogue,gem,site,ui}/`, `src/components/currency.tsx`, `playwright.config.ts`, `tests/`, `README.md`, `docs/vithana/`.

## Part 14 evidence (2026-12-25)

| Command | Result |
| --- | --- |
| `eslint --max-warnings=0 .` | Pass, no warnings |
| `tsc --noEmit` | Pass |
| Unit and integration tests | 245 passed |
| `next build` | Pass |
| Browser tests | 232 passed and 4 skipped, in two halves run at the same time |

All checks ran in a temporary copy without `.env.local`, because `pnpm dev` was open here. The halves were the tests on the production build (174) and those on the development server (58), which have separate ports and databases. The skipped tests are the Safari skip link, the filter drawer on wide screens, the mouse test on the phone size and the touch test on the desktop size.

An earlier full run had three failures, all in the tests: one measured the page position before focusing a button, and two looked for a weight that the page now shows twice. After their correction everything was run again, including the quotation demo.

Covered: buttons, arrow keys, Home, End and swipes; zoom by key, button, click and tap; panning by key and mouse; the focus inside the full screen and back on its button; the page position after closing; one photograph and one that fails; the request button on phones; a report withdrawn while the page is open; filtered results after using the full screen; a sale while the form is open (Part 08 tests); ranking, currency, exclusions and a hidden sold price. Pages were checked for overflow at 320, 390, 844 (sideways), 1024 and 1440 pixels. Screenshots of phone and desktop sizes were inspected and led to a smaller photograph on phones held sideways.

Not tested: swipes were simulated events, not a real finger; pinching, slow connections and real devices were not tried. No gallery of more than three photographs was tested. Real photographs were not available.

Changed paths: `src/components/gem/{gallery-frame,gem-gallery,photo-viewer,use-swipe,gem-detail,gem-facts}`, `src/components/ui/{drawer,icon,keep-focus-inside}`, `src/components/enquiry/quotation-form.tsx`, `src/app/globals.css`, `src/app/(site)/gems/[slug]/page.tsx`, `src/app/api/gems/[slug]/report/route.ts`, `src/server/gems.ts`, `playwright.config.ts`, `tests/`, `docs/vithana/`.

## Part 15 evidence (2026-12-25)

| Command | Result |
| --- | --- |
| `eslint --max-warnings=0 .` | Pass, no warnings |
| `tsc --noEmit` | Pass |
| Unit and integration tests | 251 passed |
| `next build` | Pass |
| Browser tests | 254 passed and 4 skipped, in two groups run at the same time (196 on the production build, 58 on the development server) |

All checks ran in a temporary copy without `.env.local`, because `pnpm dev` was open here. The skipped tests are the same four as in Part 14. After that run the focus outline of the comparison was moved outside the table, and the 22 tests of the lists passed again on a new build.

The first run of the new tests found that hidden words in the table made the whole page scroll sideways on phones, and that four stones did not quite fit a tablet. Both are fixed.

Covered: saving, reload, removal and undo by keyboard, clearing, a fifth stone, two tabs, refused and damaged storage, a lost connection, sold, archived and draft stones, a hidden sold price (integration), both currencies, a quotation form opened from the comparison, and widths of 320, 390, 768 and 1440 pixels. Several screenshots were inspected. Real phones and screen readers were not tested.

Changed paths: `src/lib/{saved,gem,gem-input,catalogue,site}.ts`, `src/server/gems.ts`, `src/app/api/gems/route.ts`, `src/app/(site)/{wishlist,compare,gems/[slug]}/page.tsx`, `src/app/admin/(signed-in)/content/[key]/preview/page.tsx`, `src/components/saved/`, `src/components/{gem,home,site,enquiry,ui}/`, `playwright.config.ts`, `tests/`, `README.md`, `docs/vithana/`.

## Part 16 evidence (2026-12-25)

| Command | Result |
| --- | --- |
| `eslint --max-warnings=0 src tests scripts` | Pass, no warnings |
| `next typegen && tsc --noEmit` | Pass |
| Unit tests | 106 passed |
| Integration tests | 149 passed, run alone |
| `next build` | Pass |
| Browser tests | 262 passed and 4 skipped, in three groups with servers and databases of their own (17, 187 and 58) |

All checks ran in a temporary copy without `.env.local`, because `pnpm dev` was open here. The skipped tests are the same four as in Part 14. A first integration run beside the browser tests had 10 failures from time limits on the busy machine. The same code passed when run alone, so do not run the two together.

Covered in `tests/e2e/pages.spec.ts` on a phone profile: private drafts of all eight pages (404, nothing in the page, its metadata, link data or the preview for guests), publishing a changed suggestion, all pages at 320, 390, 768 and 1280 pixels, every internal link on them, dates on policies, FAQ by keyboard, private testimonial notes, contact details, a message from the form to the inbox, and withdrawal while a page is open. Screenshots of the guide, FAQ, contact and terms pages were inspected.

Not tested: real texts and photographs, an Our Story page with a photograph in a browser, real phones and screen readers. The sources of the gemstone facts were read as search extracts only (`CONTENT.md`).

Changed paths: `src/lib/{site,content,starting-pages}.ts`, `src/proxy.ts`, `src/server/content.ts`, `src/server/admin/content.ts`, `src/app/(site)/{about,buying-guide,authenticity,faq,testimonials,shipping-returns,privacy,terms}/page.tsx`, `src/app/(site)/{page,contact/page,gems/[slug]/page}.tsx`, `src/app/admin/(signed-in)/content/`, `src/components/{content,home,site}/`, `playwright.config.ts`, `tests/`, `docs/vithana/`.

## Part 17 evidence (2026-12-25)

| Command | Result |
| --- | --- |
| `eslint --max-warnings=0 .` | Pass, no warnings |
| `next typegen && tsc --noEmit` | Pass |
| Unit tests | 113 passed |
| Integration tests | 166 passed, run alone |
| `next build` | Pass |
| Browser tests | 265 passed and 4 skipped, in three groups with servers and databases of their own (191, 20 and 58) |

The build and browser tests ran in a temporary copy without `.env.local`, because `pnpm dev` was open here. The skipped tests are the same four as in Part 14. After that run only the screenshot lines were removed from `imports.spec.ts`; its 3 tests passed again.

Covered: CSV and Excel round trips, the two samples, repeated confirmation, the same file twice, every kind of wrong line, formula-like text, zeros at the start of IDs, IDs of 40 and 41 characters, macros, formulas, damaged and over-large workbooks, a database failure in the middle of a batch, two tabs continuing at once, edits before and after confirmation, undoing with later edits, a withdrawn photograph and a recorded sale, and every new address without a session. The review was inspected at 320 and 1280 pixels, the main page at 1280. Reviewing 1,000 lines and applying 200 of them took under 5 seconds with the local database.

Not tested: real Excel, Numbers or Google Sheets, Safari on the new screens, Atlas and Vercel Blob. As on other admin addresses, a request without a session answers 500 and reveals nothing.

Changed paths: `src/lib/{transfer,gem-list,admin}.ts`, `src/server/spreadsheet/`, `src/server/admin/{transfers,gems,gem-views}.ts`, `src/server/models/transfer.ts`, `src/server/indexes.ts`, `src/server/README.md`, `src/app/admin/(signed-in)/{imports,gems}/`, `src/app/api/admin/{imports,gems/export}/`, `src/components/admin/{transfers/,media/asset-review.tsx}`, `playwright.config.ts`, `package.json`, `pnpm-lock.yaml`, `tests/`, `README.md`, `docs/vithana/`.

## Part 18 evidence (2026-12-25)

| Command | Result |
| --- | --- |
| `pnpm lint`, `pnpm typecheck` | Pass, no warnings |
| `pnpm test:unit` | 117 passed |
| `pnpm test:integration` | 176 passed |
| `next build` | Pass |
| Browser tests | 269 passed and 4 skipped, in groups with servers and databases of their own (170, 43, 32, 9, 8, 3 and 4) |

The build and browser tests ran in temporary copies without `.env.local`, because `pnpm dev` was open here. The first run had failures: seven from a test that looked for the word "Available", which now appears more than once, two in the new report tests, and one WebKit sign-in whose code was refused. All passed on the next run. The sign-in test has no fix: both browsers share one administrator and each code works once, so they may have met on the same code. After those runs one label on the reports page was reworded, and the build and the administrator and report tests passed again.

Covered: 200 views, 10 quotations, 3 won and 2 lost giving 5 per 100 and 60%; empty periods; both sides of midnight in Sri Lanka; live and test totals apart; simultaneous first views; refused personal values; hidden stones, programs, tracking refusals and the administrator not counted; the hourly limit; every request of the counter read in the browser while a form was filled in; totals compared with the lists they open; 320, 768 and 1280 pixels. The two pages were inspected at 1280 pixels and the reports at 320.

Not tested: real visitors, readings from Safari, a real host and Atlas. The browser test covers the counting in Chromium.

Changed paths: `src/lib/{measure,report,admin,site,starting-pages}.ts`, `src/server/{measure,enquiry-request,indexes}.ts`, `src/server/README.md`, `src/server/models/daily-count.ts`, `src/server/admin/{business-report,gem-views,session}.ts`, `src/app/api/counts/`, `src/app/(site)/{layout.tsx,gems/}`, `src/app/admin/(signed-in)/{page.tsx,reports/}`, `src/components/{measure,admin/report-parts}.tsx`, `playwright.config.ts`, `tests/`, `README.md`, `docs/vithana/`.

## Part 19 evidence (2026-12-25)

| Command | Result |
| --- | --- |
| `eslint --max-warnings=0 .` | Pass, no warnings |
| `next typegen && tsc --noEmit` | Pass |
| Unit tests | 123 passed |
| Integration tests | 176 passed, run alone |
| `next build` | Pass |
| Browser tests | 280 passed and 4 skipped, over several runs (see below) |

All checks ran in temporary copies without `.env.local`, because `pnpm dev` was open here. The skipped tests are the same four as in Part 14. The site's code did not change between the browser runs, only the new test file did. Its first versions failed three times on wrong assumptions of their own: that VG-001 was still available after the sales demo, that no stone has "price" in its name, and that sold prices were on show after the content tests. The groups before it passed in both full runs; the last run took the demo, content, pages, SEO, import and report tests in one chain without failures. The first build refused the new icon, which was then saved again with transparency.

`tests/e2e/seo.spec.ts` reads raw answers of the production build as a link preview would: every address in the sitemap (status, one canonical address naming itself, title, description, picture that opens), currencies and extra parameters, filters, searches, later pages, private and missing pages, host names, escaped text, the three availabilities, a sold price shown and hidden (page, link data, metadata, structured data), renaming there and back, archiving and withdrawing, the owner's search fields, and icons. The sharing picture and the icon were inspected.

Not tested: real crawlers, link previews in real apps, Google's Rich Results Test, and a renamed category in raw answers.

Changed paths: `src/lib/{seo,site,catalogue}.ts`, `src/app/{layout.tsx,robots.ts,sitemap.ts,favicon.ico,icon.png,apple-icon.png}`, `src/app/(site)/{page,gems/page,gems/[slug]/page,wishlist/page,compare/page}.tsx`, `src/components/site/{breadcrumbs,json-ld}.tsx`, `src/components/gem/gem-facts.tsx`, `src/server/{content,gems}.ts`, `public/share.png`, `next.config.ts`, `playwright.config.ts`, `tests/`, `README.md`, `docs/vithana/`.

## Part 20 evidence (2026-12-25)

| Command | Result |
| --- | --- |
| `eslint --max-warnings=0 .`, `tsc --noEmit` | Pass, no warnings |
| Unit tests | 123 passed |
| Integration tests | 176 passed, run alone |
| `next build` | Pass |
| Browser tests | 332 passed and 6 skipped, in three groups with servers and databases of their own (168, 106 and 58) |

All checks ran in temporary copies without `.env.local`, because `pnpm dev` was open here. Skipped are the four tests named in Part 14, and two in WebKit: tabbing through a page, and layout shifts, which Safari does not report. The first full run had eight failures: two from the ports of the test copies, three from wrong assumptions of tests (the new test file twice, and the home page test, which needed the new sort button), two time limits while the development server was compiling, and one WebKit sign-in whose code was refused, as in Part 18. The server log also showed a prerender error caused by a change of this part on the gem page. All were settled before the last run, which had no failures and no such error. After it, only the category links were given a least width of 24 pixels; the build and the layout tests then passed again.

37 pages and states were captured at 320, 375, 390, 768, 1024, 1440 and 1920 pixels and at 844 by 390, before and after, with a very long name and very large prices. Overview sheets of 22 of them were looked at before, and of 12 after.

Found and corrected:

- The focus could disappear behind the Apply bar of the filters and the Save bar of the gem editor (WCAG 2.4.11).
- A stone's page moved while loading on a desktop. The space above it and the footer now keep their place.
- On a phone held sideways, content reached under the notch.
- Sorting, filtering and searching showed nothing while waiting.
- The orders filled up to three rows on phones, and the first filter pushed the stones down.
- In the header at 1280 pixels and more, the count of Compare touched the word Wishlist.
- Standing links in the administration were 22 to 28 pixels high. Its search fields took one row each on phones.
- Catalogue photographs on desktops were larger than needed.

Speed in the laboratory: median of five loads, Chromium, production build and database on this computer. "Phone" is 390 pixels with a processor four times slower, 1.6 Mbit/s and 150 ms delay.

| Page | LCP before | LCP after | CLS before | CLS after |
| --- | --- | --- | --- | --- |
| Home, phone | 896 ms | 784 ms | 0 | 0 |
| Catalogue, phone | 848 ms | 792 ms | 0 | 0 |
| Stone, phone | 1096 ms | 836 ms | 0 | 0 |
| Home, desktop | 352 ms | 348 ms | 0 | 0 |
| Catalogue, desktop | 372 ms | 376 ms | 0 | 0 |
| Stone, desktop | 344 ms | 348 ms | 0.092 | 0 |

The desktop loading times did not change. Photographs of the catalogue on a desktop went from 141 to 80 KB. No long tasks blocked the page. INP was not measured, and none of these are field results.

Also checked by program: every tab stop of eleven pages at three sizes, the page position behind the menu, the forms on a screen 340 pixels high as with an open keyboard, slow answers, and a zoom of 200% as a width of 640 pixels.

Known limits: another category or search moves stones that are in both lists to new places. With text alone enlarged to 200% on a 390-pixel phone the header is too wide; zooming the page is fine.

Not tested: real phones, tablets, notches and keyboards, screen readers, real photographs, and Safari's own speed.

Changed paths: `src/app/globals.css`, `src/app/(site)/gems/`, `src/app/admin/(signed-in)/`, `src/app/{not-found,dev/components/preview}.tsx`, `src/components/catalogue/{filter-panel,sort-menu}.tsx`, `src/components/ui/{button.ts,link-pending.tsx}`, `src/components/{admin,content,gem,home,saved,site}/`, `src/components/currency.tsx`, `playwright.config.ts`, `package.json`, `pnpm-lock.yaml`, `tests/e2e/{layout,home}.spec.ts`, `docs/vithana/`.

## Part 21 evidence (2026-12-25)

| Command | Result |
| --- | --- |
| `eslint --max-warnings=0 .`, `tsc --noEmit` | Pass, no warnings |
| Unit tests | 124 passed |
| Integration tests | 188 passed |
| `next build` | Pass |
| Browser tests | 340 passed and 6 skipped, in three groups with servers and databases of their own (153, 75 and 112) |
| `pnpm audit` | No known vulnerabilities |
| `pnpm db seed`, `backup`, `restore`, `restore --from-env`, `reset --rehearsal` | 77 records and 80 files saved and restored into a separate local database; the last restore was refused because records were there |

The build, browser tests and rehearsal ran in temporary copies without `.env.local`, because `pnpm dev` was open here. The skipped tests are the same six as in Part 20. The first browser run had six failures: a low link on the new page (corrected), four wrong assumptions of the new tests, and the WebKit sign-in whose code was refused, as in Parts 18 and 20. Its cause was that both browsers could be given the same single-use code. The test server now gives each code once.

Findings, corrections, the list of every entrance and the remaining risks are in `docs/vithana/SECURITY.md`; backup, restore, keys and outages in `docs/vithana/RECOVERY.md`.

Covered: every admin page and admin address as a stranger, with a made-up cookie and as link data, from a list read from the files; a captured server action without the session, from another site and from the signed-in site; headers and content policy; database operators and server-owned fields in both forms; removal of details, its record, a failure in the middle, and repeats; retention as a trial run, unconfirmed, confirmed, and with a request changed after the list was shown; earlier testimonials; settings saved before the new choice; backup and restore with exact types, photographs, a damaged file and a full database; the Git history searched for credentials by pattern.

Not tested: the real Atlas, Blob store or host, an outside review, and Safari on the new screens beyond the layout tests.

Changed paths: `next.config.ts`, `src/proxy.ts`, `src/lib/{admin,privacy,settings,starting-pages}.ts`, `src/server/{log,action-result,enquiry-request,indexes,settings}.ts`, `src/server/admin/{privacy,enquiries,inbox,settings}.ts`, `src/server/models/{enquiry,privacy-event,store-settings}.ts`, `src/app/admin/`, `src/app/api/{counts,admin/imports}/route.ts`, `src/components/admin/privacy-controls.tsx`, `scripts/{backup,db,local-database}.ts`, `package.json`, `playwright.config.ts`, `tests/`, `README.md`, `docs/vithana/`.

## Part 22 evidence (2026-12-25)

| Command | Result |
| --- | --- |
| `pnpm lint`, `pnpm typecheck` | Pass, no warnings |
| `pnpm test:unit` | 124 passed |
| `pnpm test:integration` | 188 passed |
| `pnpm test:e2e` | 536 passed, 10 skipped, 0 failed: the last results of all 546 tests, run in groups with servers of their own after the last corrections |
| `pnpm test:load` | Pass with 1,000 and 10,000 stones; at most 7 database connections |

All of this ran in clean copies installed from the lockfile, without `.env.local`, because `pnpm dev` was open here. What each test covers, the commands and the measurements are in `docs/vithana/QA.md`.

Failures on the way: a rehearsal of the workflow failed in three places (the link test in Firefox, the zoom test in Chromium and Android). In the final runs, one of three full browser passes failed: a shared address with a currency, on Android, after which 190 tests did not run. In each case the test looked a moment too early. For the last one a probe with a processor six times slower found the currency cookie still missing in 9 of 16 tries when the test moved on; it came within 0.1 s. The tests now wait for the finished state itself, without fixed pauses or retries. No file under `src` was changed.

The next full run had one more failure: the inventory test in WebKit did not see "Sold" within 5 seconds, as in the Part 09 evidence. Its picture was overwritten before it was studied, so the cause is likely, not proven. The test did not fail again in 13 repeats. In 120 timed changes of stock none was lost, but on the development server they took up to 3.4 seconds. The checks of these two test files may now take 20 seconds, as the ones for compiling already could; a change that never appears still fails.

The first run on GitHub (commit `b7cda40`) passed the unit, integration and large-stock jobs. Its browser job had 533 passed, 10 skipped and 3 failed, all in WebKit. In two of them, text typed into the gem editor was missing. That led to a real fault: before its scripts were ready, an administrator page showed fields that did not record what was typed, so a price could be missing from what was saved. With scripts held back by 2.5 seconds this happened in 4 of 4 tries on the finished site; the contact form for visitors kept its text. `WhenReady` now keeps these forms closed until then. A new test failed on the earlier build, with 36 open fields, and passes in three browsers. After the change all browser tests passed: 539, with 10 skipped. The third failure is not explained: after the menu closed, the page stood 68 pixels higher than before. It has not happened on this computer. The run for commit `ca08797` then passed all four jobs, with 542 browser tests passed and 10 skipped. The third failure did not return, but its cause is still unknown.

Not tested: real devices, Atlas, Blob and a host.

Changed paths: `.github/workflows/checks.yml`, `playwright.config.ts`, `package.json`, `tests/load/catalogue.ts`, `tests/unit/log.test.ts`, `tests/e2e/{catalogue,enquiries,gem-detail,layout,saved,smoke}.spec.ts`, `tests/e2e/storefront.ts`, `README.md`, `docs/vithana/{BRIEF,PROGRESS,QA}.md`.

## Part 23 evidence (2026-12-25)

| Command | Result |
| --- | --- |
| `pnpm lint`, `pnpm typecheck` | Pass, no warnings |
| `pnpm test:unit` | 131 passed |
| `pnpm test:integration` | First run: 189 passed, 3 ran out of time. After the change below: 192 passed |
| `pnpm test:e2e` | Build passed. 537 passed, 10 skipped, 2 failed. The repeat of the failed group: 32 passed |
| `pnpm config:check --connect` | `.env.local`: the settings are well formed and the online database answers. One thing to correct: indexes are missing in `enquiries`, `contentversions`, `transfers`, `transferrows`, `dailycounts` and `privacyevents`. No stone is published, none of the five choices is confirmed, and nine items of content are open. It only read |
| `pnpm config:check preview`, `live` | Refused, because their files do not exist yet. Made-up live settings with a local database and no usable sign-in or file key: all three refused |

All tests ran in a clean copy without `.env.local`. There was no single run without a failure. The three integration tests (password hashing, drawing pictures) passed the default limit of 5 seconds on a busy computer; the limit is now 30 seconds, also for the preparation before each test, which ran out of its 10 seconds in another run on an overloaded computer. A second clean copy with both limits passed all 192 as well. The two browser tests were `inventory.spec.ts` lines 39 and 149 in Chromium. Their traces show every request answered, but in 3 to 18 seconds each on the development server, until the 90 seconds of the test were over. On a quieter computer they took 28 and 11 seconds. No cause in the site was found.

**Dry run, ready:** the site itself, a production build without demo data, test sign-in or development pages, the check of the settings, the rights of the database user, backup and restore with demo data. **Dry run, missing:** every item under "Release-critical" in `LAUNCH.md`. No preview or live settings exist yet. The project files hold no owner-supplied photographs, texts or prices, and none of the choices is confirmed in them.

Not tested: any real host, the real file store and the rights of the real database user with the new check, and the prices, which come from the providers' pages of that day.

Changed paths: `scripts/{check-config,config-rules}.ts`, `src/server/content.ts`, `src/server/admin/content.ts`, `package.json`, `vitest.config.mts`, `.env.example`, `tests/unit/{config-rules,spreadsheet}.test.ts`, `tests/integration/config.test.ts`, `tests/e2e/smoke.spec.ts`, `README.md`, `docs/vithana/`.

## Part 24 evidence (2026-12-25)

**Candidate:** commit `ca08797` on `main`, plus uncommitted changes that touch no code of the site: the command `demo` in `package.json`, `README.md`, and `ACCEPTANCE.md`, `LAUNCH.md`, `PROGRESS.md` and `QA.md` in `docs/vithana/`.

| Command | Result |
| --- | --- |
| `pnpm lint`, `pnpm typecheck` | Pass, no warnings |
| `pnpm test:unit` | 131 passed |
| `pnpm test:integration` | 192 passed, in two halves |
| `pnpm build`, then all browser tests | 542 passed, 10 skipped: the last result of each. First run: 538 passed, 4 failed |
| `pnpm test:load` | Pass with 1,000 and 10,000 stones; at most 7 connections, 102 and 58 answers a second |
| GitHub, commit `ca08797` | All four jobs passed |
| `ACCEPTANCE.md`, played by a script against `pnpm demo` | Every line happened as written, after the sheet was corrected in two places |

All of this ran in clean copies without `.env.local`. The browser tests ran in three groups at once, each with its own servers, which overloaded the computer (load above 80 on 8 processors). Four tests then ran into their time limits: the upload in `media.spec.ts` and the closing of the menu in `preview.spec.ts` in Chromium, and two in `enquiries.spec.ts` in Firefox. Their whole groups passed when repeated with one worker (29 and 36 passed).

The WebKit failure seen once on GitHub (the page 68 pixels higher after the menu closes) is still unexplained. Late fonts are not the cause: in 12 tries, 8 of them with fonts held back, the page never moved.

**Review of the candidate:** no credentials, private files, forgotten debug output or unexpected binary files are tracked; the only development page is left out of the build. The prompt pack in `.claude/` is unchanged by this release, but it has been in the public repository since an earlier commit. It holds no secrets, and the owner may decide whether it should stay. (Wrong, corrected in Part 25: pushes to `main` are deployed by Vercel.) The GitHub apps of Vercel and Netlify can see the repository.

**Not done:** no commit, push or deployment, because none was authorised. No access protection, isolation, photographs or sign-in were checked online, and no real phone was used.

Changed paths: `package.json`, `README.md`, `docs/vithana/{ACCEPTANCE,LAUNCH,PROGRESS,QA}.md`.

## Part 25 evidence (2026-12-25)

**Production is PENDING.** No sign-off and no authorisation exist, so nothing was pushed, deployed, promoted or changed at Vercel, in DNS or in a database. The complete record is `docs/vithana/RELEASE.md`.

| Command | Result |
| --- | --- |
| `pnpm lint`, `pnpm typecheck`, `pnpm build` | Pass |
| `pnpm test:unit` | 131 passed |
| `pnpm test:integration` | 192 passed, in two halves |
| `pnpm test:e2e:built` | 542 passed, 10 skipped, in two groups with servers of their own |
| `pnpm test:load` | Pass with 1,000 and 10,000 stones; at most 7 connections |
| GitHub, commit `483f25c` | Browser job **failed**: 1 of 552, the repeated upload in WebKit. Not reproduced here, cause unknown |
| `pnpm config:check --connect` | The same open items as in Part 23 |
| Public pages and DNS, read only | The site is public, see below |

**Correction of Parts 23 and 24:** they said that nothing had been deployed. GitHub's list of deployments is empty, but Vercel marks commits as deployed since `5e1221d`, and the domain, registered on 2026-12-24, serves the shop. It is empty, may be listed by search engines, takes contact messages without a privacy page, and redirects `vithanagems.com` to `www` against its own canonical addresses.

All tests ran in clean copies without `.env.local`. No file of the site was changed.

Changed paths: `docs/vithana/{RELEASE,PROGRESS,LAUNCH,QA,SEO,ACCEPTANCE,BRIEF}.md`.

## Part 26 evidence (2026-12-25)

| Command | Result |
| --- | --- |
| `pnpm lint`, `pnpm typecheck` | Pass |
| `pnpm test:unit` | 134 passed, 3 of them new |
| `pnpm test:integration` | 192 passed, in two halves |
| `pnpm build` and browser tests | Build passed. 542 passed, 10 skipped, in two groups with servers of their own |
| `pnpm test:load` | Pass with 1,000 and 10,000 stones; at most 7 connections |
| The main path of `OWNER-GUIDE.md`, sections 1 to 8, played by a script against `pnpm demo` | Each step worked as written. The pictures come from this run and show made-up data |
| `pnpm audit`, `pnpm outdated` | No known vulnerabilities. Only TypeScript is older than the latest, on purpose |
| Addresses in the public sitemap | All three answer 200 |

All tests ran in clean copies without `.env.local`. No file of the site was changed. The failed browser job on GitHub for `483f25c` has not been repeated; the test passed here again.

**Found while writing:** a new laboratory report waits for review under Photographs, "Not in the listing yet", and not beside its upload field. It works, and the guide explains it. Moving it would be a small improvement for later.

`tests/unit/handover.test.ts` fails when a button named in the owner's guide no longer exists, when a document leads to a missing file, or when the inventory names a missing test or page.

**Not done:** nothing was committed, pushed, scheduled or sent. Who holds the four accounts and how they are recovered is not known, so those fields in `OPERATIONS.md` are open.

Changed paths: `docs/vithana/{OWNER-GUIDE,OPERATIONS,INVENTORY,BRIEF,PROGRESS,QA,RELEASE}.md`, `docs/vithana/images/`, `tests/unit/handover.test.ts`, `README.md`.

## Online trial (2026-12-26)

The finished site filled with samples on the real services, for the owner to try before the handover: `TRIAL.md`. Nothing was committed, pushed or deployed, and no setting at Vercel, Atlas or the domain was changed.

- `pnpm db:trial setup | seed | clear` and `pnpm trial` (port 3104) read `.env.trial.private` alone. The database must be named `vithana_sample`, in the address and on the open connection. `config:check` refuses that name for a preview or the live site.
- `clear` deletes the files one by one by the names in the trial's records, and only names in the site's own form. If one fails, the records stay.
- The samples gained the cases listed in `AUDIT.md`, Phase 7. Saving them now takes few writes: about 30 seconds over the network instead of thousands of single ones.
- The local-only guard of `db:seed` and `db:reset` is unchanged.

| Check | Result |
| --- | --- |
| Fill, clear | 4,711 records and 204 files, then 0 and 0. A file that the trial does not name stayed |
| Fill twice | Same digest of all records and of the names, sizes and times of all files |
| Public pages and functions, phone (390) and desktop (1440) | 80 of 80 on the trial, 80 of 80 on `pnpm demo --full` |
| Administrator pages, phone and desktop | All 10 sections with their subpages, 77 addresses at each width |
| Administrator functions and each setting | All passed on `pnpm demo --full` |
| Reads of the administrator pages on Atlas | Passed with a script that stands in for the sign-in, `$median` included. The pages themselves wait for the owner's sign-in |
| `pnpm lint`, `pnpm typecheck`, `pnpm build` | Pass, no warnings |
| `pnpm test:unit` | 146 passed |
| `pnpm test:integration`, in three parts at once | 228 passed |
| `pnpm test:e2e`, Chromium, Firefox and WebKit, in a clean copy | 575 of 587 passed, 12 skipped as before |

The first runs of these browser checks had failures of their own: they did not wait for a list, or looked for a wrong label. No fault of the site was found. My test requests were removed from the trial afterwards; its digest is again that of the first filling.

**Known and left:** the old address of a renamed category answers 200 and moves the browser on, while a stone's old address answers with a real redirect.

**Waits for the owner:** signing in with the authenticator app and uploading a photograph from the browser, both on the trial.

## Pending external checks

- Live copy: the owner decides whether it stays open, stops automatic releases, and finds out which database, file store and sign-in it uses (`RELEASE.md`).
- GitHub: the browser job that failed for `483f25c` passed for `4386742`. The repeated upload could not be made to fail in WebKit in the audit (`AUDIT.md`); if it fails again, look for the cause.



- Sign-in: on 2026-12-25 the new credentials worked on the development site with Atlas, in and out, with a calculated code. The owner still has to try a real authenticator app.
- Vercel Blob: on 2026-12-25 the store in `.env` passed a check of writing, reading, the upload permission, refusal without the key (403) and deletion. On 2026-12-26 the online trial stored, showed and deleted 204 files. Uploading from a browser is untested; the owner does it with `TRIAL.md`, step 4.
- Home page: the owner's photograph (square, sharp, true colours), headline, opening text and story are still to be supplied.
- Settings: run `pnpm config:check --connect` for the online database, and later for preview and live. It only reads.
- Atlas: whether the Free and Flex plans are offered in Mumbai is not confirmed. `$median` and snapshot reads worked on the owner's cluster on 2026-12-26 (MongoDB 8.0.40); its plan is not known here.
- Texts: the owner supplies and approves the content listed in `CONTENT.md`; the policies need legal advice.
- Preferred address: the owner confirms `vithanagems.com` without `www`. At the host `vithanagems.com` redirects to `www` today, the other way round (`RELEASE.md`, "Domain").
- Search tools and link previews: the checks after launch in `docs/vithana/SEO.md`. Real crawlers, WhatsApp, Facebook and the Rich Results Test are untested.
- Acceptance: the owner fills in `ACCEPTANCE.md`.
- Preview: create it with the commands in `LAUNCH.md`, section 3, which have not been run, then do "Test the preview" there. The first Vercel deployment of a project is always public.
- Hosting: the owner approves a host (`LAUNCH.md`), then check photograph upload, sign-in and the hourly limits there.
- Atlas, Parts 10, 11, 17, 18 and 21: run `pnpm db:indexes --from-env` again for the inbox, content, import, daily total and removal indexes.
- Backup: run `pnpm db:backup` once for the real database and Blob store, and try the result out with `pnpm db restore <folder>` (`RECOVERY.md`). Not done, because it copies real data.
- Owner: retention period, who answers requests for removal, and where backups are kept (`SECURITY.md`).
- Vercel Blob upload from a browser under the new content policy: the policy allows the address, a real upload is untested.
- Reports: real field readings and live totals exist only after release. The median works on the owner's Atlas cluster.
- Spreadsheets: open an export and a template in real Excel, save, and upload them. Import a large file with Atlas and Vercel Blob, where each line takes longer than on this computer.
- Layout: try the site on a real iPhone and Android phone, upright and sideways, with the keyboard open, and with VoiceOver or TalkBack.
- Gallery: try swiping, pinching and panning on a real iPhone and Android phone, with real photographs.
- Inbox: opening a real mail, phone and WhatsApp app from the links is untested; only the link addresses are.
- Atlas: connection and `pnpm db:indexes --from-env` worked on 2026-12-25, on the database `vithana`. A quotation and a message were saved there on 2026-12-26, in the trial's database.
- GitHub: the workflow `Checks` passed for commit `ca08797` (Part 22 evidence). If "the menu holds the page still and gives it back" fails again in WebKit, look for the cause; it failed once. A newer push cancels a running check. The workflow is fixed to Ubuntu 24.04 because of the MongoDB version.

## Prerequisites to note

- pnpm is not installed globally on the build machine; checks ran through `npx pnpm@12.30.1`.
- MongoDB and Docker are not installed on the build machine. `pnpm db:start` and the integration tests download MongoDB once and then reuse it.
