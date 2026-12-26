# Tests and release checklist

What is tested automatically, how to repeat it, and what a person still has to check. Results of 2026-12-26, from a clean install, on a Mac with 8 processors, with made-up data only.

## Results

| Suite | Passed | Failed | Skipped | Command |
| --- | --- | --- | --- | --- |
| Lint and types | all | 0 | 0 | `pnpm lint && pnpm typecheck` |
| Unit | 139 | 0 | 0 | `pnpm test:unit` |
| Integration, with a replica set of its own | 217 | 0 | 0 | `pnpm test:integration` |
| Production build and browsers | 575 | 0 | 12 | `pnpm test:e2e` |
| 1,000 and 10,000 stones | both sizes | 0 | 0 | `pnpm build && pnpm test:load` |

The browser line gives the last result of each test. In the full run of Part 24 four tests ran out of time on an overloaded computer; all passed when their groups were repeated (`PROGRESS.md`). The table under "Large stock" was measured in Part 22; the repeat in Part 24 passed as well.

**On GitHub** all four jobs passed on 2026-12-25 for commit `ca08797`, with 542 browser tests passed and 10 skipped. The first run had 3 failures in WebKit. Two led to a correction (below). The third, the place of the page after the menu closes, did not return, but its cause is unknown.

The next run, for commit `483f25c`, **failed**: one WebKit test of 552, "an upload can be cancelled and tried again". The same revision passed all tests on this computer, and the cause is unknown. See "Evidence" in `RELEASE.md`.

The twelve skipped ones are tests that make no sense in one of the browsers: a finger without a touch screen (2), a mouse on a phone (2), the filter drawer on a wide screen (2), the Tab key in Safari (2), layout shifts, which only Chromium measures (2), and the width of the stand-in fonts, also measured in Chromium (2). On GitHub that last test is skipped in Chromium too, because Linux has no Arial.

## Run it again

From a clean start, with Node.js 24 or newer:

```bash
npm install --global pnpm@12.30.1
pnpm install --frozen-lockfile
pnpm exec playwright install chromium firefox webkit
pnpm lint && pnpm typecheck && pnpm test:unit && pnpm test:integration
pnpm test:e2e                  # stop `pnpm dev` first
pnpm test:load                 # uses the build that test:e2e made
```

- One file: `pnpm test:e2e:built --no-deps tests/e2e/search.spec.ts`
- One browser: `pnpm test:e2e:built --no-deps --project=admin-firefox`
- After a failure: `pnpm exec playwright show-trace test-results/<folder>/trace.zip`

Each run makes its own databases and throws them away, so it can be repeated at any time. Ports 3100 to 3106 must be free, but for 3104, which `pnpm trial` uses. The settings in `.env.local` are blanked, and browsers may not reach other computers. No test is retried. A test that fails now and then is a fault to be found: one of the last three full runs failed that way, and its cause was corrected (see below).

## Browsers

| Project | Stands for | Covers |
| --- | --- | --- |
| Chromium, desktop | Chrome and Edge | Everything |
| WebKit, iPhone 13 | Safari on a phone | Everything but content, SEO, imports, protection and reports, which run once |
| Firefox, desktop | Firefox | Visitors, sign-in and the layout of every page |
| Chromium, Pixel 7 | Chrome on Android | Everything that a visitor does |

The layout tests also set widths from 320 to 1920 pixels in the first three. These are the browsers' engines on a computer, not real devices.

## Release checklist

Files are in `tests/`; "e2e" and "integration" are folders there.

| Requirement | Evidence |
| --- | --- |
| **1. Finding a stone** | |
| Navigation, every link | e2e `smoke`, `home`, `catalogue` "a visitor browses", `layout` "the menu" |
| Exact ID, never a hidden stone | integration `search` "a full ID"; e2e `search` "a search from the header" |
| Combined filters and their counts | e2e `search` "filters combine"; integration `search` "every count" |
| Going back keeps place and filters | e2e `search` "filter, open a stone, go back", `gem-detail` "filtered results return" |
| Price order, tied and empty results | integration `search` "equal prices", `catalogue` "price order"; `load/catalogue.ts`; e2e `search` "nothing found" |
| **2. Two currencies** | |
| Every view and form | e2e `catalogue` "one choice changes every amount", `home`, `saved` (wishlist and comparison), `gem-detail`, `enquiries` |
| Never converted | integration `inventory` "changing one price never moves the other" |
| No stale or mixed amounts | e2e `catalogue` "one choice" looks at every frame, "going back after a change" |
| Two independent sessions | e2e `catalogue` "two visitors keep their own currency" |
| **3. Wishlist and comparison** | |
| Kept after a reload, two tabs | e2e `saved` "a guest saves stones", "two tabs" |
| At most four compared | e2e `saved` "a comparison takes four stones" |
| Missing or sold stones | e2e `saved` "lines up what is known", "withdrawn or sold meanwhile" |
| No or damaged browser storage | e2e `saved` "refuses storage", "damaged storage" |
| **4. A stone's page** | |
| Gallery by keyboard, mouse and finger | e2e `gem-detail` |
| Reports only while approved | integration `media` "a report is served only while"; e2e `media` "visitors get the approved report", `gem-detail` "a report withdrawn" |
| Drafts and archived stones are private | integration `inventory` "public lookups hide drafts"; e2e `catalogue` "missing, draft and archived" |
| Treatments always disclosed, claims only with evidence | integration `inventory-tools` "treatment details"; unit `gem-rules` "favourable claims" |
| Private evidence stays private | e2e `security` "the proof behind a claim" |
| Hidden sold prices | integration `search` and `catalogue` "a hidden sold price"; e2e `seo` "a hidden sold price is nowhere" |
| **5. Quotations** | |
| The sales demo of Part 10 | e2e `demo` |
| Simultaneous and repeated sending | integration `enquiries` "clicks at the same moment", "an identical repeat"; e2e `enquiries` "clicks twice", "a lost answer" |
| New price or sale while writing | integration `enquiries` "being saved at the same moment wins"; e2e `enquiries` "a new price", "a stone sold meanwhile" |
| Offer is optional | integration `enquiries` "a request without an offer" |
| Message without a stone | e2e `enquiries` "a general message", `pages` "a message from the contact page" |
| A failed save, then again | integration `enquiries` "a failure saves nothing"; e2e `smoke` "a message that cannot be saved stays" |
| **6. Administration** | |
| Nobody else gets in | e2e `admin`, `security`; integration `admin-access`, `admin-input` "refuses a stranger"; unit `admin-guard` |
| Hostile values change nothing | integration `admin-input` "operators and odd values", `enquiries` "database operators"; unit `spreadsheet`, `media-files` |
| Editing, also at the same time | e2e `inventory`; integration `inventory-tools` "a stale change" |
| Private notes | integration `inbox` "notes are dated"; e2e `demo` |
| Stock from available to sold and back | integration `inventory-tools` "from draft to sale", "a sale is undone"; e2e `inventory` |
| Old addresses lead on | integration `inventory` "old slugs"; e2e `seo` "renaming" |
| Earlier texts restored | integration `content` "an earlier version comes back"; e2e `content` "from draft to visitors, back" |
| Testimonials only with permission | integration `content` "a hidden testimonial"; e2e `pages` "testimonials keep their notes private" |
| **7. The rest** | |
| Import with review, and undo | e2e `imports`; integration `transfers` |
| Safe export | integration `transfers` "an export follows the filters"; unit `spreadsheet` |
| Reports add up | integration `reports`; e2e `reports` |
| Metadata, headings and sitemap | e2e `seo`; unit `seo` |
| Speed on a slow phone | Measured in the audit (`AUDIT.md`, Phase 5); e2e `catalogue` "one photograph loads" |
| Keyboard, contrast and names | e2e `layout` (axe, covered focus), `gem-detail`, `saved`, `media` |
| Phones | WebKit and Android projects; widths, size of controls and long words in `layout` |
| Personal details removed, backup restored | integration `privacy`, `backup`; e2e `privacy` |
| Settings of each stage, without showing them | unit `config-rules`; integration `config` |
| Logo, icons and drawings: one source, own work, samples marked | unit `pictures`; e2e `smoke` "the logo", "a drawing fills the opening", "the build holds no demo data" |
| The content policy stops nothing the site needs | e2e `security` "the content policy" |
| The online trial writes to its own database only, and clears only its own files | unit `trial`; integration `trial` |
| No demo data or test sign-in in production | e2e `smoke` "the build holds no demo data" |
| A database user limited to one database | integration `config` "a user who may only read and write" |
| **8. Large stock** | `pnpm test:load`, below |

## Large stock

`tests/load/catalogue.ts` fills a temporary database with copies of the demo stones, on purpose with many equal prices, weights and dates. It walks through every page of five orders and checks that each stone comes once and in order. MongoDB's own profiler counts what each page reads. Then 20 visitors ask for 600 pages without a pause.

| Page | 1,000: alone | 1,000: 20 visitors | 10,000: alone | 10,000: 20 visitors |
| --- | --- | --- | --- | --- |
| First page | 16 ms | 184 ms (95%: 201) | 54 ms | 298 ms (95%: 339) |
| Price order in LKR | 17 ms | 185 ms (95%: 210) | 55 ms | 298 ms (95%: 337) |
| Combined filters | 19 ms | 190 ms (95%: 220) | 83 ms | 309 ms (95%: 351) |
| Exact ID | 12 ms | 182 ms (95%: 203) | 24 ms | 304 ms (95%: 347) |
| Words | 15 ms | 185 ms (95%: 206) | 31 ms | 307 ms (95%: 357) |
| Nothing found | 11 ms | 155 ms (95%: 181) | 25 ms | 272 ms (95%: 309) |
| Middle of the list | 15 ms | 205 ms (95%: 226) | 55 ms | 343 ms (95%: 371) |
| A stone's page | 12 ms | 170 ms (95%: 190) | 30 ms | 322 ms (95%: 378) |
| Answers a second | | 112 | | 64 |

Times are medians of whole answers; "95%" is the time within which 95 of 100 came. The final repeat on the same day was slower: 105 answers a second at 1,000 stones and 33 at 10,000, where 95% came within 611 to 737 ms, about twice the times above. The cause is not established; other work on this computer is possible. Records read and connections were the same.

- **Read at 10,000:** a page of the list asks 8 to 11 questions about stones and files, always through an index. It examines 20,000 to 43,000 stored records, because the filters show counts for the whole stock. The slowest single query took about 0.1 s.
- **Connections:** 7 at most for one running copy of the site (5 for work, 2 with which the driver watches the server). A host that runs many copies needs 7 for each; compare that with the limit of the Atlas plan.
- **What limits the speed:** up to about 1,000 stones it is drawing the pages in one Node.js process, not the database. At 10,000 the counts beside the filters take 27 of the 41 ms of a search.
- **Tried and not kept:** an index on category, name and ID halved the records read but changed no time. Counting in two steps would save about 20 ms at 10,000 stones, at the price of a second set of filter rules. Neither is worth it for this shop. Look again above some 20,000 stones.

The site, the database and the visitors shared one computer without network delay. Atlas and a real host will differ. The command fails on wrong pages, failed answers, scans without an index or more than 10 connections, never on time alone.

## On GitHub

`.github/workflows/checks.yml` runs four independent jobs for each push to `main` and each pull request: code and unit tests, integration tests, build and browser tests, and large stock. It deploys nothing, uses no secret and may only read the repository. It uses GitHub's own actions only, fixed to exact versions. Standard runners cost nothing for a public repository.

The repository is public, so anybody can read the logs and the files of a failed run. CI therefore records no traces, which would hold cookies, headers and typed passwords. It keeps only pictures of failed tests, for seven days. They show made-up data, and passwords as dots. A test that failed on purpose confirmed this.

## Corrected in this part

- A unit test failed or passed depending on the folder the project was in, and would have failed on GitHub.
- Firefox did not start on this Mac, because it could not make its folder in the user's Library. The tests now give it a home in `.local/firefox`.
- The layout shift test would have passed in Firefox without measuring anything. It now runs in Chromium only.
- Three tests failed only when the computer was slow. One read links that were just being replaced. One found the text of the closed full screen a moment too long. One left a shared address before the browser had kept its currency, which takes up to 0.1 s after the page comes alive. All now wait for the finished state itself, without fixed pauses.
- The inventory tests use the development server, which took up to 3.4 seconds for a change with six tests at once. One check gave up after 5 seconds, most likely for that reason. These checks may now take 20 seconds; a change that never appears still fails.
- Administrator forms showed fields before they could record what was typed, so on a slow connection a price could be missing from what was saved. They now stay closed until then. Covered by e2e `admin` "no editor takes text".
- The currency on the wishlist had no browser test.

## Tried by a person

`ACCEPTANCE.md` is the owner's list. `pnpm build` and `pnpm demo` start the finished site for it, with made-up stones in a temporary database. `pnpm demo --full` fills every page and screen as well.

`pnpm db:seed` fills the local database the same way. `tests/integration/samples.test.ts` proves that the samples obey the rules of the site, cover every state, can be repeated, name nobody real and never replace the owner's own texts.

`pnpm trial` starts the site with the same samples on Atlas and Vercel Blob, for the owner's list in `TRIAL.md`. On 2026-12-26 a script went through the public pages and functions there, and through the administrator's on `pnpm demo --full`; results in `PROGRESS.md`, "Online trial".

Both main journeys were gone through step by step on 2026-12-26, with the screens looked at; see Phase 8 in `AUDIT.md`. That was not the owner's acceptance.

## Not covered by any test

Real phones, screen readers, Excel, mail and WhatsApp apps, search engines, Atlas, Vercel Blob and the host. They are listed under "Pending external checks" in `PROGRESS.md`.
