# Pre-release audit

Where the audit stands, for whoever continues it. The rules are in `BRIEF.md`; earlier results are in `PROGRESS.md`.

| Phase | State |
| --- | --- |
| 1. Baseline | **Done** on 2026-12-25 |
| 2. Code and business logic | **Done** on 2026-12-25 |
| 3. Backend, API and security | **Done** on 2026-12-26 |
| 4. UI, UX and mobile | **Done** on 2026-12-26 |
| 5. Performance and SEO | **Done** on 2026-12-26 |
| 6. Logo and images | **Done** on 2026-12-26. The owner approved a logo on the same day |
| 7. Sample data | **Done** on 2026-12-26 |
| 8. Fix and verify | **Done** on 2026-12-26 |

## Verdict

**Ready with conditions.** The code is ready for a private preview. Every fault that was found is corrected, except the small points under "Looked at and left as it is", which cost no data and show nothing private. It must not go live before these are settled, and none of them can be settled in the code:

1. The owner stops automatic releases, and accepts the site with `ACCEPTANCE.md` (`RELEASE.md`).
2. The live site has a database, file store and sign-in of its own, and `pnpm config:check live --connect` finds nothing to correct.
3. Real stones, photographs, texts, contact details and policies are in place, the policies with legal advice (`INTAKE.md`, `CONTENT.md`).
4. The preview passes "Test the preview" in `LAUNCH.md`, on real phones too, and a backup was restored once.
5. Somebody has searched for trademarks similar to the logo (`LOGO.md`). The owner approved the logo on 2026-12-26.

Faults found and corrected: **0 critical, 0 high, 2 medium, 30 low.** One old failure on GitHub has no known cause ("Failures that existed before the audit").

## Baseline

Commit `4386742`, which was `main` here and on GitHub. The working tree was clean: nothing staged, changed or stashed.

All commands ran one after another in a clean clone, installed from the lockfile and without `.env.local`, on a Mac with 8 processors. A clone was needed because `next dev` was open in the project folder.

| Command | Passed | Failed | Skipped | Time |
| --- | --- | --- | --- | --- |
| `pnpm lint` | all, no warnings | 0 | 0 | 7 s |
| `pnpm typecheck` | all | 0 | 0 | 6 s |
| `pnpm test:unit` | 134 in 20 files | 0 | 0 | 4 s |
| `pnpm test:integration` | 192 in 18 files | 0 | 0 | 80 s |
| `pnpm build` | yes, no warnings | 0 | 0 | 9 s |
| `pnpm test:e2e` | 542 of 552 | 0 | 10 | 4.8 min |

The browser tests ran in Chromium, Firefox and WebKit in one run, without repeats. The ten skipped tests are the ones explained in `QA.md`.

GitHub's run for the same commit also passed all four jobs, with the same counts and the large-stock test.

`pnpm test:load` and `pnpm audit` were not run here; they belong to Phase 3.

## Failures that existed before the audit

None in this run. Two older ones have no known cause. Both happened once, on GitHub, in WebKit:

| Test | Seen | Since then |
| --- | --- | --- |
| "an upload can be cancelled and tried again" (`media.spec.ts`) | Commit `483f25c` | Passed here and on GitHub for `4386742` |
| "the page stays where it was behind the menu" | Commit `b7cda40` | Passed in every recorded run since |

Phase 4 looked for both and could not bring either back. The menu test passed 30 times out of 30. The upload test passed 29 times out of 30 with a file name of its own each time, and the odd one met the limit of 30 photographs in the test listing. It also passed 20 times out of 20 while the server's answers were held back by up to 3 seconds, which rules out the one race that the code could have. The cause on GitHub is still unknown.

## Seen in the logs, to look at later

- The server wrote `Error: aborted` (`ECONNRESET`) 13 times during the browser tests. It means that a browser closed its connection early, most likely when a test left a page. No test failed.
- Messages about a missing `MONGODB_URI` are expected: one test server runs without a database on purpose.

## Findings

### Phase 2: code and business logic

Nothing critical or high. Every fix has a test that failed on the old code first, except the last one, which only removes unused code.

| Severity | Area and place | Problem | Fix | Proof |
| --- | --- | --- | --- | --- |
| Medium | Disclosure, `publicationProblems` in `src/server/admin/gems.ts` | Treatment details beside "Not specified", or beside "Untreated" without evidence, were hidden from visitors without a word. An owner who wrote only "Minor oil" would think that it was disclosed. | A stone cannot be published or changed in that state. The message says what to do. Drafts may hold it. | integration `inventory-tools` "treatment details that visitors would not see", `transfers` "lines with mistakes" |
| Low | Import, `toInput` in `src/server/admin/transfers.ts` | `[Clear]` with a capital letter was saved as a word, for example as the colour, and shown to visitors. | It works however it is typed. | integration `transfers` "[clear] works however it is typed" |
| Low | History, `changeStock` in `src/server/admin/gems.ts` | The server took the reason for a corrected sale also for a stone that was not sold, and kept it in the history. The screen never sends this. | Refused. | integration `inventory-tools` "only a sale can be corrected" |
| Low | Clean-up, `listCleanup` in `src/server/admin/media.ts` | The list took the 200 oldest files and then left out those in use. With 200 old files in use, an unused one never appeared. | Files in use are left out first. | integration `media` "many old files in use" |
| Low | Undo, `save` in `src/server/admin/transfers.ts` | If preparing an undo failed half-way, its lines stayed in the database for good. | They are removed, as they already were for an import. | integration `transfers` "a review that cannot be saved" |
| Low | Unused code | `resolveCurrency`, `toPublicSettings` and two types were used by no page. Two tests checked them, which proved nothing about the site. | Removed. The currency test now checks `parseCurrency`, which the site uses; the settings test keeps its other checks. | Lint, types and all tests |

**After the first fix**, a published stone that is already in the hidden state refuses every change, also "sold", until its treatment is put right. None of the sample stones is affected. The real database was not looked at.

**Looked at and left as it is:**

- An export has no limit, while an import takes 1,000 stones. `SPREADSHEETS.md` tells the owner to split larger files.
- A list ordered by price could not go to its next page beyond a price of 86 trillion. No real price comes near.
- A report for the year 0000, typed into the address by the administrator, gave a wrong first day. Corrected in Phase 8.

### Results after Phase 2

The corrected code ran in the same clean clone as the baseline.

| Command | Passed | Failed | Skipped | Time |
| --- | --- | --- | --- | --- |
| `pnpm lint`, `pnpm typecheck`, `pnpm build` | all, no warnings | 0 | 0 | 8 to 12 s each |
| `pnpm test:unit` | 134 | 0 | 0 | 5 s |
| `pnpm test:integration`, in two halves at once | 197, five of them new | 0 | 0 | 79 s |
| `pnpm test:e2e` | 543 of 553, one of them new | 0 | 10 | 4.7 min |

`pnpm test:load` was not run; it belongs to Phase 3.

### Phase 3: backend, API and security

Nothing critical, high or medium. Nobody got in, nothing private came out, and no value sent in place of another changed a record. Every fix has a test that failed on the old code first, except the one for the log.

| Severity | Area and place | Problem | Fix | Proof |
| --- | --- | --- | --- | --- |
| Low | Access, `src/app/api/admin/**` | A made-up or expired session cookie got the answer 500 and an entry in the error log. No data left. | One wrapper, `adminRoute` in `src/server/admin/route.ts`, checks first and answers 401. | e2e `security` "every private page and address" (now 401, where it accepted 500); unit `admin-guard` "every admin address" |
| Low | Search, `src/lib/gem-list.ts` and `src/server/admin/enquiries.ts` | An invisible null character in the search of gems or enquiries, for example from pasted text, gave an error page, and an export gave 500. | Control characters count as spaces. | integration `inbox` "listed apart", `inventory-tools` "the list searches" |
| Low | Files, `readAssetFile` and `openUpload` in `src/server/admin/media.ts` | An address with an impossible file ID gave 500. | 404 for a file, 409 for an upload. | integration `media` "answers plainly", "a file arrives in parts" |
| Low | Private documents, `checkPdf` in `src/server/media/inspect.ts` | A PDF with a script was accepted when its name was written with numbers (`/J#53` for `/JS`). Only the administrator can upload or open such a file. | Names are decoded before the check. | unit `media-files` "unsuitable files" |
| Low | Log, the overview and `admin-shell.tsx` | A failure to count enquiries wrote the whole database error to the log. | `logFailure`, as elsewhere for private data. | unit `log`; read in the code |

**What was tried** against the production build with a temporary database: 411 requests, before and after the fixes.

| Attempt | Result |
| --- | --- |
| Every admin page, address, operation and server action signed out, and with a made-up cookie | Refused, and the database was the same afterwards. integration `admin-input` calls 67 operations and 35 server actions, and fails when a new one is not listed |
| Database operators, lists and odd numbers in place of every value of every admin operation (2,220 calls) | Nothing found or changed that should not be |
| The same in every field of both public forms; empty, broken and deeply nested bodies; unknown fields | 400 |
| Another site, no origin, another content type | 403 or 415 |
| 17 KB and 5 MB to a form, over 3 MB and 12 MB to the import | 413 |
| The same request eight times at once | One record, one answer |
| 22 messages from one address, 12 from one mailbox | Refused after 20 and after 10 |
| Scripts and formulas in names and messages | Kept as text. Exports put an apostrophe in front, and the import takes it away again |
| SVG, HTML, GIF, PDF and cut files under another name, 81 megapixels, a picture with a script behind it | Refused; the last one is redrawn without the script |
| Zip bomb, XML entities, macros, formulas and random bytes as a spreadsheet | Refused with a reason in under half a second |
| Strange catalogue addresses, page marks, encodings, file names and image addresses | An ordinary page, or 400 or 404. Images can only be resized from `/photos/` |
| Methods that an address does not have | 405 |

Sign-in, single-use codes, session expiry and end, headers and the content policy are covered by integration `admin-access` and e2e `admin` and `security`, which passed. The removal of personal details was read again and is covered by `privacy` in both folders.

**Speed of the admin area** with 10,000 stones, 20,000 enquiries and 3,000 old files, read from MongoDB's profiler:

| Read | Time | Records read |
| --- | --- | --- |
| Gem list; its last page; a search in it | 3 ms; 66 ms; 149 ms | 53; 9,630; 20,003 |
| Enquiries; a search in them; follow-ups due | 1 ms; 20 ms; 1 ms | 25; 26,666; 800 |
| Retention plan | 24 ms | 60,003 |
| Unused files, without a limit | 43 ms | 16,002 |
| Export of everything, Excel; CSV | 449 ms; 109 ms | 10,007 |

Every read of a list has an index that fits, or takes less than 0.15 s without one. A further index would slow down each save for no gain, so none was added. Required fields, limits and unique indexes match the rules in `src/lib`.

**Packages:** `pnpm audit` finds no known vulnerability. Only TypeScript has a newer version, 7.1.2 instead of 6.0.3. That is a major upgrade, so it was not made. It is a tool for development and never reaches visitors.

**Looked at and left as it is:**

- Next.js itself answers 500 to an address with a broken percent sign under `/photos/` and `/api/gems/`, and to more than 1 MB sent to a page. None of our code runs, and nothing is shown.
- Reading pages has no limit for each visitor. A flood has to be stopped at the host; see "Remaining risks" in `SECURITY.md`.
- Ten other places write the whole error to the log. They read public data only, and the message helps to find the cause.
- A PDF can hide a script inside a compressed part, which the check does not unpack. Such a file stays private and is only ever downloaded.
- On 29 February a retention period of whole years ended one day early. Corrected in Phase 8.

### Results after Phase 3

The corrected code ran in the same clean clone.

| Command | Passed | Failed | Skipped | Time |
| --- | --- | --- | --- | --- |
| `pnpm lint`, `pnpm typecheck`, `pnpm build` | all, no warnings | 0 | 0 | seconds |
| `pnpm test:unit` | 135, one of them new | 0 | 0 | 4 s |
| `pnpm test:integration`, in two halves at once | 200, three of them new | 0 | 0 | 80 s |
| `pnpm test:e2e` | 543 of 553 | 0 | 10 | 5.7 min |
| `pnpm test:load`, before and after the fixes | both sizes, both times | 0 | 0 | 2 min each |
| `pnpm audit` | no known vulnerability | 0 | 0 | seconds |

With 10,000 stones and 20 visitors at once, the slowest page took 337 ms before the fixes and 384 ms after (median), with 65 and 56 answers a second and at most 7 database connections. The database read exactly as many records both times, and the fixes do not touch these pages. The second run came straight after the browser tests, which is the likely reason for the difference.

### Phase 4: UI, UX and mobile

Nothing critical or high.

| Severity | Area and place | Problem | Fix | Proof |
| --- | --- | --- | --- | --- |
| Medium | Every page, `src/fonts/index.ts` and `globals.css` | On a slow line the page jumped when its fonts arrived, because the letters shown until then were 3% too narrow. The catalogue moved by 0.227 on a wide screen and admin pages by up to 0.172; 0.1 is the limit. | Stand-in fonts measured for each weight. The largest movement is now 0.037. | e2e `layout` "text is as wide before its font arrives as after" |
| Low | Long words, `globals.css`, `admin/media`, `button.ts` | One very long word in a name or testimonial made the page wider than a phone. | Such words break. | e2e `layout` "a very long word does not widen the page" |
| Low | Links in the footer, contact details, breadcrumbs, currency choice and admin header | 44 pixels high, but as little as 24 wide. | At least 44 both ways. | e2e `layout` "fits every screen", which now measures the width too |
| Low | Filters, `filters.tsx` | A long list of choices ended exactly between two of them, so nothing showed that there were more. | The last visible choice is cut in half. | Looked at |
| Low | Categories, `category-manager.tsx`, `operations.ts` | Several mistakes ran together in one line without full stops, far from their fields. | Each stands beside its field, and together they read as sentences. | integration `inventory-tools` "categories are added"; e2e `inventory` "categories" |
| Low | Gem and content editors | After a refused save the cursor did not always go to the first wrong field. | It does. | e2e `inventory` "a gem is created, edited" checks the field |
| Low | Preview of a text, `content/[key]/preview` | No main heading for screen readers. | A hidden one. | e2e `layout` "fits every screen" now expects exactly one |
| Low | Overview, gem list, enquiries, reports, footer | Words on one row did not stand on one line; the gem list's buttons wrapped on a phone. | Aligned. | Looked at before and after |

**What was checked** on the production build with a temporary database: long names, missing facts, every stock status, enquiries of each kind.

| Check | Extent | Result after the fixes |
| --- | --- | --- |
| Sideways scroll, small controls, overlaps, one main heading, axe | 54 pages at 320, 360, 390, 430, 768, 1024, 1280, 1440, 1920 and a phone held sideways, in Chromium, WebKit and Firefox | Clean |
| Tab key: every control visible, named and ringed, none a trap | 30 pages on a small desktop and a phone | Clean |
| Larger letter, word and line spacing (WCAG 1.4.12) | The same 30 pages | Nothing cut off |
| Movement while loading, on a slowed line and processor | The same pages, phone and desktop | At most 0.037 |
| Menu, filters, order, photo viewer and zoom, forms with mistakes, sent and failed, wishlist and comparison empty, with one and failed, sign-in, photo and import panels | Chromium and WebKit at 320, 390, 1440 and sideways | Pictures looked at; the faults are in the table above |
| No database | 7 pages | A plain message and **Try again**; the contact form stays usable |

**Looked at and left as it is:**

- axe says that the zoomed photograph cannot be scrolled with the keyboard. It can, with the arrow keys.
- On pages with a form, the browser reported that the content policy blocked a test by the library Zod. Corrected in Phase 8.
- The admin navigation takes four rows on a phone. Nothing is hidden, so no menu was added.
- When the database fails while a page is already on its way, the page says so but its status is 200.
- Android has no Arial, so its own font stands in unmeasured, and pages there may still move a little.

**Not tested:** real phones and their on-screen keyboards, screen readers, and forced colours in Windows.

### Results after Phase 4

The corrected code ran in the same clean clone.

| Command | Passed | Failed | Skipped | Time |
| --- | --- | --- | --- | --- |
| `pnpm lint`, `pnpm typecheck`, `pnpm build` | all, no warnings | 0 | 0 | seconds |
| `pnpm test:unit` | 135 | 0 | 0 | 2 s |
| `pnpm test:integration`, in two halves at once | 200 | 0 | 0 | 80 s |
| `pnpm test:e2e` | 565 of 577, 22 of them new | 0 | 12 | 5.1 min |

### Phase 5: performance and SEO

Nothing critical, high or medium.

| Severity | Area and place | Problem | Fix | Proof |
| --- | --- | --- | --- | --- |
| Low | Catalogue, `gems/page.tsx`, and wishlist | Three photographs were fetched ahead of everything else, while a phone shows one. On a slow line the main one took 2.50 s, just over the limit. | Only the first one goes ahead. | e2e `catalogue` "one photograph loads before all others" |
| Low | Photographs on phones, `sizes` in six files | The page margins were left out, so sharp phone screens fetched 1,200 pixels where 1,080 are enough. | The real widths are stated. | Measured: the copy fetched at 390, 412 and 768 pixels |
| Low | Category pages, `gems/page.tsx` | Search engines may list each category, but its main heading was "Gemstones" and its trail ended there. | Both carry the name of the category. | e2e `seo` "one stone has one address", `home` "a category leads" |
| Low | Owner's pages, `toMetadata` | Pages without a search description all had the same one, that of the home page. | The opening text of the page is used. | unit `seo` "a page without texts"; e2e `seo` "the owner's search title" |
| Low | Home page | Its title in search was only "Vithana Gems". | "Vithana Gems \| Gemstones from Sri Lanka", from its own title. The owner can write another. | unit `seo`; e2e `smoke` |
| Low | Link previews, `shareDefaults` | The language was given as "en", which is not in the form that previews expect. | "en_GB". | Read in the code |

**Speed on a phone, first visit.** Median of three visits to the production build with a temporary database on this computer. The browser slowed the line to 1.6 Mbit/s with 0.56 s for each answer, the slow-phone setting of Google's Lighthouse, and the processor ten times. The photographs were made up, 2,400 pixels wide and as detailed as real ones. LCP is the time until the main content shows (limit 2.5 s), CLS the movement (limit 0.1), and TBT the time in which the page could not answer.

| Page | LCP before | LCP after | CLS | TBT |
| --- | --- | --- | --- | --- |
| Home | 2.44 s | 2.44 s | 0.000 | 48 ms |
| Catalogue | 2.50 s | 2.48 s | 0.000 | 53 ms |
| A stone | 2.12 s | 2.11 s | 0.000 | 53 ms |
| Our Story | 2.38 s | 2.35 s | 0.000 | 47 ms |
| Contact, guide, FAQ, terms, comparison | 1.5 to 1.6 s | 1.6 s | 0.001 | 47 to 56 ms |
| Wishlist, opened first of all | **5.37 s** | **5.34 s** | 0.000 | 50 ms |
| Wishlist, loaded with the site's scripts already there | not measured | 1.50 s | | |
| Wishlist, by its link in the header | not measured | text 1.1 s, photograph 2.5 s | | |

The gain for the catalogue lies within the differences between runs (2.44 to 2.48 s after the change). On a desktop with a fast line every page shows its main content within 0.5 s, and moves by at most 0.021.

**Answer to a tap** (INP, limit 200 ms): 16 actions on the slowed processor, among them the menu, filters, wishlist, photographs, full screen and both forms. The slowest took 96 ms.

**What was checked:**

| Check | Result |
| --- | --- |
| 57 addresses, found by following every link: one title, description and main heading each, order of headings, words for links and pictures, no double ID, no script error | Clean, after the fixes above |
| Canonical address, the same for a program and in the browser; none beside "noindex" | Right |
| Sitemap: every open page, each reachable by a link; nothing private | Right |
| Prices in titles, descriptions, previews and structured data | None |
| Breadcrumb data against the trail on the page | The same |
| Missing pages; a slash at the end; double slashes; renamed stones (e2e `seo`) and categories (integration `catalogue`) | 404, or one step to the right address |
| Keeping of files: scripts, styles and fonts for a year, resized photographs 4 hours, pages never | As intended |

**Looked at and left as it is:**

- **The wishlist on a very first visit** is over the limit. The list exists only in the visitor's browser, so the page has to load its script before it can ask for the stones. Its frame and text show after 1.6 s. The page is not in search, and people reach it from the site, where it is within the limit.
- **Very sharp phone screens** (2.6 pixels for each point) fetch larger photographs. On the same slow line the main one is there after 3.0 to 3.3 s. Smaller copies would bring it under the limit and show less detail of the stones. That is the owner's choice.
- AVIF pictures would be about a quarter smaller than WebP, but blur fine detail sooner and take longer to make for the first visitor.
- Forms need 40 KB more script than other pages, because the browser checks with the same rules as the server. It does not delay what is seen.
- Resized photographs stay for 4 hours and not longer, so that a withdrawn one disappears (`MEDIA.md`).
- Addresses with capital letters answer 404. The site makes none.

**Not tested:** Lighthouse itself, which is not installed, real phones and lines, Atlas and Vercel, whose distance adds to every time above, and what Google makes of the site.

### Results after Phase 5

The corrected code ran in the same clean clone.

| Command | Passed | Failed | Skipped | Time |
| --- | --- | --- | --- | --- |
| `pnpm lint`, `pnpm typecheck`, `pnpm build` | all, no warnings | 0 | 0 | seconds |
| `pnpm test:unit` | 136, one of them new | 0 | 0 | 2 s |
| `pnpm test:integration`, in two halves at once | 200 | 0 | 0 | 80 s |
| `pnpm test:e2e` | 569 of 581, four of them new | 0 | 12 | 5.8 min |

### Phase 6: logo and images

**Logo.** Three original proposals, each as a horizontal version and a symbol, in navy and in white, stand side by side in `LOGO.md`. The first, "The Setting", is recommended and in use in one place, `src/components/site/logo-drawing.tsx`. The owner approved it on 2026-12-26, after the audit; see "The approved logo" below.

**Gaps that were filled:**

| Severity | Area and place | Problem | Fix | Proof |
| --- | --- | --- | --- | --- |
| Low | Home page, `opening.tsx` | Without a photograph and a stone, which is how the public copy starts, half of the opening was empty on wide screens. | A line drawing of a cut stone, skipped by screen readers. Phones keep the room for the words. | e2e `smoke` "a drawing fills the opening" |
| Low | Sample stones, `stand-ins.ts` | Every sample was the same oval, whatever its cut, and three views of a stone were one picture in three colours. Galleries and cuts could not be judged. | Drawn by cut (six) and by side (front, side, back), each with "SAMPLE" in the picture. | unit `pictures` "sample pictures" |
| Low | Sample data | No picture for the owner's pages could be tried. | Three sample pictures in the demo's library. Phase 7 puts them on pages. | unit `pictures` |

Every picture of the project is listed with its source and licence in `MEDIA.md`. All are the project's own; none is linked from another site. The photographs that only the owner can supply are listed in `INTAKE.md`, "Photographs to take".

**What was checked:** the logo and the drawing at 320, 390, 768 and 1440 pixels, in the header, the footer and on the sign-in page, and with a visitor's own colours, where a fixed white would have vanished. The logo is as wide as the text it replaces, so nothing moved.

**Weight:** the first version of the logo doubled the size of every page (75 to 147 KB before compression), because its outlines were repeated in the page's data. Drawn by the browser's script it costs about 5 KB on the first visit and 2 to 3 KB each time a page is loaded afresh. On the slow phone of Phase 5 the main content showed after 2.44 s on the home page (2.38 s without the logo), 2.30 s in the catalogue (2.49 s) and 2.21 s for a stone (2.11 s). These differences are within those between runs.

**Not done:** a search for similar trademarks, a test of the logo in print, and any photograph of a real stone.

**The approved logo.** After the decision the browser icons and the sharing picture were drawn from the logo's own files; before, they showed a plain V and the name. The icon for the browser tab now holds 48, 32 and 16 pixels instead of one size. An enlarged look at the letters showed a fault of this phase: when the outlines were shortened, the left foot of the M came apart and the bars of both A's were tilted, in all three proposals and in the header. The outlines were drawn again and compared with the font. unit `pictures` now compares the icons and the sharing picture with the approved files, and fails with the old pictures. This fault is not in the totals of the verdict. With these changes lint, types and build are clean, and 143 unit, 217 database and 575 of 587 browser tests pass (12 skipped, as before). The load test was not repeated.

### Results after Phase 6

| Command | Passed | Failed | Skipped | Time |
| --- | --- | --- | --- | --- |
| `pnpm lint`, `pnpm typecheck`, `pnpm build` | all, no warnings | 0 | 0 | seconds |
| `pnpm test:unit` | 139, three of them new | 0 | 0 | 4 s |
| `pnpm test:integration`, in two halves at once | 200 | 0 | 0 | 80 s |
| `pnpm test:e2e` | 575 of 587, six of them new | 0 | 12 | 6.2 min |

The browser run before this one had one failure: the test that looks for a hidden
sold price took an internal number of the framework, 19999, for the price 99.99.
Nothing had leaked. The test now looks for the exact price, and is no less strict.

### Phase 7: sample data

`pnpm db:seed` fills the local database with a whole sample shop, and `pnpm demo --full` starts the finished site with it. Plain `pnpm demo` stays as it was, because `ACCEPTANCE.md` and the browser tests count on empty pages and inboxes. The samples are in `scripts/samples.ts`, `sample-stones.ts` and `sample-content.ts`.

| Collection | Records | Cases |
| --- | --- | --- |
| Category | 10 | Seven in use, one for other products, one hidden, one empty |
| Gem | 58 | 48 published (42 available, 3 reserved, 3 sold), 8 drafts, 2 archived. Every treatment and none; missing weight, type, colour, shape, origin or report; the smallest, the largest, the longest name, special letters. Each draft lacks something else, two lack nothing |
| Asset | 100 | Photographs from JPEG, PNG and WebP, reports, a private PDF. Approved, waiting, refused, withdrawn, one that will replace another, and an upload that stopped halfway |
| FileChunk | 204 | The files themselves, as the local database keeps them. Online there are none: the files are in Vercel Blob |
| Redirect | 4 | Two old addresses of one stone, one of a sold stone, one of a category |
| StoreSettings | 1 | Two choices confirmed, the others open; requests kept for 24 months |
| InventoryEvent | 181 | First prices, price changes, reserving, selling, a sale taken back with its reason, publishing, archiving. Each history ends at what the stone is now |
| Enquiry | 36 | 26 quotations and 10 messages at every stage; follow-ups late, due today, tomorrow and later; with and without an offer; the longest texts; two older than 24 months; three with the personal details removed |
| PrivacyEvent | 4 | A removal for each of the three reasons, and deleted earlier testimonials |
| Content | 15 | Every page and part of the site, marked as a sample and published, but for the menu, which was withdrawn again. One has a newer draft, one was brought back. The brand shows one social link, and its draft holds one that is not confirmed |
| ContentVersion | 39 | Saved, published, withdrawn, restored |
| Transfer | 9 | From CSV and Excel. Done, undone, the undoing itself, interrupted, with problems, waiting for the confirmation |
| TransferRow | 15 | Ready, applied, unchanged, changed meanwhile, wrong; a new stone taken back into the archive, a stone reserved by an import, a warning about lost evidence |
| DailyCount | 4,239 | Views and page speed for 75 days, marked as test figures |
| AdminSession | 0 | Only signing in makes one |
| RateCount | 0 | Only using the forms makes one |

**People and numbers:** the people are fictional and their addresses end in `example.com`. Telephone numbers are those that Britain, the United States, Australia and France keep for fiction; the Sri Lankan ones cannot exist. Every stone is called "Demo", every picture and page says "sample".

**Repeating and refusing:** a second run leaves every record exactly as it was, and also puts back what was tried on the samples, such as a confirmed import. Stones, requests, texts and settings that somebody else made stay, and the command names the texts it left alone. A database that is not on this computer is refused; the online trial below has a command of its own.

| Severity | Area and place | Problem | Fix | Proof |
| --- | --- | --- | --- | --- |
| Low | Release check, `config-rules.ts` | It looked for demo records among stones, categories and files only. Sample requests, texts or imports left behind would have passed. | It looks in every collection. | integration `config` "samples stop a hosted site even when their stones are gone" |

Two pieces moved so that the samples use the site's own code: the columns of a spreadsheet row (`src/server/spreadsheet/cells.ts`) and the words that replace removed details (`src/lib/privacy.ts`). Neither changed.

**What was checked in a browser:** with `pnpm demo --full`, after signing in through the form, 102 public and 121 administrator pages. All opened, none was wider than 320 or 1440 pixels, and none wrote an error. The accessibility check had one remark: in a low window the buttons under the catalogue filters cover part of the next heading. The list scrolls, and in Chromium the keyboard never led to a covered one, so it stays. Signing in made one session and two limit counts; a message made two more and one request.

**Not in the samples:** a file that is just being deleted, which lasts a moment, and an import line that was refused in the act, which integration `transfers` covers.

**Added on 2026-12-26, after the audit.** The samples were compared again with every model, text field, setting and status. These cases were missing and are in the table now: social links, a photograph that waits to replace another, an Excel import, an import that reserves a stone and drops evidence, and an import whose undoing archived the stone it had added. Left out on purpose: a file or an import line in the middle of its work, live visit figures (samples must count as tests), and other values of settings, which change the whole site. Records are now saved in groups and files sixteen at a time, so that filling a database over the network takes about half a minute.

**Online trial.** `pnpm db:trial` puts the same samples into `vithana_sample` on Atlas and Vercel Blob (`TRIAL.md`). Measured there on 2026-12-26: 4,711 records and 204 files; after clearing 0 and 0, while a file that the trial does not name stayed; a second filling changed no record and stored no file. Tests: unit `trial`, integration `trial`.

### Results after Phase 7

| Command | Passed | Failed | Skipped | Time |
| --- | --- | --- | --- | --- |
| `pnpm lint`, `pnpm typecheck`, `pnpm build` | all, no warnings | 0 | 0 | seconds |
| `pnpm test:unit` | 139 | 0 | 0 | 4 s |
| `pnpm test:integration`, in two halves at once | 216, sixteen of them new | 0 | 0 | 90 s |
| `pnpm test:e2e` | 575 of 587 | 0 | 12 | 6.7 min |

### Phase 8: fix and verify

Nothing critical, high or medium was open. The points that earlier phases had left were looked at again, and the whole change of the audit was read once more. Three could be corrected in a few lines. Each test failed on the old code first.

| Severity | Area and place | Problem | Fix | Proof |
| --- | --- | --- | --- | --- |
| Low | Personal data, `outdated` in `src/server/admin/privacy.ts` | On 29 February the retention period reached one day too far, so a request could be offered for removal a day early. Removal is for good. | The last day of February counts. | integration `privacy` "on a leap day the period ends no earlier" |
| Low | Forms and editors, `src/lib` | The library Zod tried to compile code, and the content policy refused it. The forms worked, but every visit wrote an error, which would hide real ones. | `zod-in-browser.ts` tells Zod not to try. | e2e `security` "the content policy stops nothing", which used to leave this error out and no longer does |
| Low | Reports, `readPeriod` in `src/lib/report.ts` | The year 0000 in the address gave a wrong period. | Days before 2000 count as a mistake, like other impossible dates. | unit `report` "a period is whole days" |

A first version of the second fix made pages with a form 50 KB heavier. The speed readings below showed it, and it was replaced before anything was committed.

**Journeys, one step at a time in Chromium** against the production build with `pnpm demo --full`. They were steered by commands, not by a human hand, and each screen was looked at.

| Journey | What happened |
| --- | --- |
| Visitor on a phone (390 pixels): home, menu, catalogue, filter by colour and price, a stone, full screen, wishlist, comparison, other currency | Every step as intended |
| Request with a wrong address, no country and no number | Refused beside the three fields, the first one focused. Sent once after correction, with one reference |
| Sign-in with a wrong password, then the right one | Refused, then open |
| Request: contacted, note, follow-up today, quoted, won | Each step in the history; the follow-up was due, and gone once won |
| Stone: reserved, sold, corrected | Visitors saw each state at once and could ask only while it was available. Selling asks first, and declining changed nothing. A correction needs a reason and a tick; visitors never see the reason |
| Our Story: draft, preview, publish | Visitors saw the new title only after publishing |
| A spreadsheet with mistakes, then a good one, then undoing it | Mistakes named by line and nothing applied. Two stones saved, the USD price changed and the LKR price not. After undoing, the price was back and the new stone archived |
| Sign out | The administrator's pages were closed |

No page wrote an error and the server logged none.

**Speed before and after the whole audit**, slow phone, first visit, measured one after the other as in Phase 5. Median of three visits, for the stone of nine:

| Page | Main content, `4386742` | Now | Script, before | Now |
| --- | --- | --- | --- | --- |
| Home | 2.42 s | 2.40 s | 187 KB | 179 KB |
| Catalogue | 2.47 s | 2.30 s | 180 KB | 182 KB |
| A stone | 2.22 s | 2.42 s | 227 KB | 220 KB |
| Our Story | 2.36 s | 2.37 s | 177 KB | 179 KB |
| Contact | 1.60 s | 1.57 s | 224 KB | 217 KB |
| Wishlist, opened first of all | 5.38 s | 5.15 s | 179 KB | 181 KB |

Nothing moved while loading (0.000 before and after), and loading kept the pages from answering for 45 to 70 ms in all. The stone now takes either 2.2 or 2.4 s. This server sends six files at a time, and since the logo of Phase 6 the photograph sometimes waits for a place. It stays within the limit of 2.5 s. A host that sends all files together should not show it; that is untested.

### Results after Phase 8

After the last change, in the clean copy. `pnpm audit` finds no known vulnerability.

| Command | Passed | Failed | Skipped | Time |
| --- | --- | --- | --- | --- |
| `pnpm lint`, `pnpm typecheck`, `pnpm build` | all, no warnings | 0 | 0 | seconds |
| `pnpm test:unit` | 139 | 0 | 0 | 3 s |
| `pnpm test:integration`, in two halves at once | 217, one of them new | 0 | 0 | 93 s |
| `pnpm test:e2e`, Chromium, Firefox and WebKit | 575 of 587 | 0 | 12 | 7.5 min |
| `pnpm test:load`, 1,000 and 10,000 stones | both sizes | 0 | 0 | 2 min |

The computer was slower than in Phase 3. With 10,000 stones and 20 visitors at once the site gave 43 answers a second; the original version, run straight afterwards, gave 42. With 1,000 stones it was 107 and 112. The database read the same number of records as before.

### The rules, and what proves them on the server

| Rule | Where it is enforced | Proof |
| --- | --- | --- |
| Two prices, never converted | Separate fields in `gem-input.ts`; no exchange rate exists in the code | integration `inventory` "changing one price never moves the other"; unit `money` |
| Whole minor units, whole thousandths | `parseDecimal` works on whole numbers of any length and refuses more decimals | unit `money`, `gem-rules` |
| Valid status changes, a corrected sale | `changeStock`, `stockProblem` | integration `inventory-tools` "a gem goes from draft to sale", "a sale is undone only", "only a sale can be corrected" |
| Quotations only for available stones, reserving nothing | `takeSnapshot` reads and marks the stone in one step | integration `enquiries` "is reserved, sold, hidden or missing", "being saved at the same moment wins", "a request without an offer" (the stone is compared before and after) |
| The actual sale price is never exposed | It is never asked for: no field exists, and an unknown one is refused | unit `gem-rules` "editors cannot set protected fields" |
| Private evidence is never exposed | `toPublicGem` lists the public fields one by one | **New:** e2e `security` "the proof behind a claim is in no public answer" (pages, page data, link previews, API, sitemap); integration `transfers` "an export follows the filters"; unit `gem-rules`, `log`. No stone data is cached on the server: there is no `use cache` in the code |
| Origin, natural and untreated need evidence | `toPublicGem`; `stated` in `catalogue.ts` for filters; `dropOldEvidence` when a value changes | unit `gem-rules` "favourable claims"; integration `search` "claims without evidence", `inventory` "changing a claim discards" |
| Treated and synthetic are always disclosed | `toPublicGem`, and now `publicationProblems` | unit `gem-rules`; integration `inventory-tools` "treatment details" |
| No edit overwrites another | `revision`, checked inside the transaction | integration `inventory` "only one of two simultaneous edits", `inventory-tools` "a stale change of any kind", `content` "a change made on an old version", `inbox` "of two simultaneous changes" |
| Old addresses neither loop nor chain | A redirect names the stone, not an address | integration `inventory` "old slugs lead straight", `catalogue` "addresses lead to a listing"; e2e `seo` "renaming" |
| Imports: review first, undo later | `confirmTransfer`, `applyLine`, `createRestore` | integration `transfers` "sample becomes drafts", "undoing puts back", "a stone changed after the review" |
| A listed or offered price is never revenue | `business-report.ts` returns counts only | integration `reports` "200 views" (no amount in the report); the page says that there is no figure for revenue |

## Coverage

Files added after the audit, for the online trial: `scripts/trial.ts`, `scripts/trial-database.ts`, `tests/setup/blob.ts`, `tests/unit/trial.test.ts`, `tests/integration/trial.test.ts`. They are not in the counts below.

339 tracked files: everything in `src`, `scripts`, `tests` and `.github`, and the files in the root. A tick means that the whole file was read, not that it was approved. Pictures were looked at; of the two fonts only the file type was checked. `pnpm-lock.yaml` is made by pnpm and was not read line by line: all 582 packages come from the npm registry with a checksum.

### Root (11 of 12)

- [x] `.env.example`
- [x] `.gitignore`
- [x] `AGENTS.md`
- [x] `README.md`
- [x] `eslint.config.mjs`
- [x] `next.config.ts`
- [x] `package.json`
- [x] `playwright.config.ts`
- [ ] `pnpm-lock.yaml`
- [x] `pnpm-workspace.yaml`
- [x] `tsconfig.json`
- [x] `vitest.config.mts`

### .github/workflows (1 of 1)

- [x] `.github/workflows/checks.yml`

### scripts (11 of 11)

- [x] `scripts/admin-setup.ts`
- [x] `scripts/backup.ts`
- [x] `scripts/check-config.ts`
- [x] `scripts/config-rules.ts`
- [x] `scripts/db.ts`
- [x] `scripts/fixtures.ts`
- [x] `scripts/local-database.ts`
- [x] `scripts/sample-content.ts`
- [x] `scripts/sample-stones.ts`
- [x] `scripts/samples.ts`
- [x] `scripts/stand-ins.ts`

### src (1 of 1)

- [x] `src/proxy.ts`

### src/app (9 of 9)

- [x] `src/app/apple-icon.png`
- [x] `src/app/favicon.ico`
- [x] `src/app/global-error.tsx`
- [x] `src/app/globals.css`
- [x] `src/app/icon.png`
- [x] `src/app/layout.tsx`
- [x] `src/app/not-found.tsx`
- [x] `src/app/robots.ts`
- [x] `src/app/sitemap.ts`

### src/app/(site) (16 of 16)

- [x] `src/app/(site)/about/page.tsx`
- [x] `src/app/(site)/authenticity/page.tsx`
- [x] `src/app/(site)/buying-guide/page.tsx`
- [x] `src/app/(site)/compare/page.tsx`
- [x] `src/app/(site)/contact/page.tsx`
- [x] `src/app/(site)/error.tsx`
- [x] `src/app/(site)/faq/page.tsx`
- [x] `src/app/(site)/gems/[slug]/page.tsx`
- [x] `src/app/(site)/gems/page.tsx`
- [x] `src/app/(site)/layout.tsx`
- [x] `src/app/(site)/page.tsx`
- [x] `src/app/(site)/privacy/page.tsx`
- [x] `src/app/(site)/shipping-returns/page.tsx`
- [x] `src/app/(site)/terms/page.tsx`
- [x] `src/app/(site)/testimonials/page.tsx`
- [x] `src/app/(site)/wishlist/page.tsx`

### src/app/admin (31 of 31)

- [x] `src/app/admin/(signed-in)/categories/actions.ts`
- [x] `src/app/admin/(signed-in)/categories/page.tsx`
- [x] `src/app/admin/(signed-in)/content/[key]/page.tsx`
- [x] `src/app/admin/(signed-in)/content/[key]/preview/page.tsx`
- [x] `src/app/admin/(signed-in)/content/actions.ts`
- [x] `src/app/admin/(signed-in)/content/page.tsx`
- [x] `src/app/admin/(signed-in)/enquiries/[reference]/page.tsx`
- [x] `src/app/admin/(signed-in)/enquiries/actions.ts`
- [x] `src/app/admin/(signed-in)/enquiries/page.tsx`
- [x] `src/app/admin/(signed-in)/gems/[id]/page.tsx`
- [x] `src/app/admin/(signed-in)/gems/[id]/photos/page.tsx`
- [x] `src/app/admin/(signed-in)/gems/[id]/preview/page.tsx`
- [x] `src/app/admin/(signed-in)/gems/actions.ts`
- [x] `src/app/admin/(signed-in)/gems/new/page.tsx`
- [x] `src/app/admin/(signed-in)/gems/page.tsx`
- [x] `src/app/admin/(signed-in)/imports/[id]/page.tsx`
- [x] `src/app/admin/(signed-in)/imports/actions.ts`
- [x] `src/app/admin/(signed-in)/imports/page.tsx`
- [x] `src/app/admin/(signed-in)/layout.tsx`
- [x] `src/app/admin/(signed-in)/media/actions.ts`
- [x] `src/app/admin/(signed-in)/media/page.tsx`
- [x] `src/app/admin/(signed-in)/page.tsx`
- [x] `src/app/admin/(signed-in)/privacy/actions.ts`
- [x] `src/app/admin/(signed-in)/privacy/page.tsx`
- [x] `src/app/admin/(signed-in)/reports/page.tsx`
- [x] `src/app/admin/(signed-in)/settings/actions.ts`
- [x] `src/app/admin/(signed-in)/settings/page.tsx`
- [x] `src/app/admin/error.tsx`
- [x] `src/app/admin/layout.tsx`
- [x] `src/app/admin/sign-in/actions.ts`
- [x] `src/app/admin/sign-in/page.tsx`

### src/app/api (12 of 12)

- [x] `src/app/api/admin/enquiries/new/route.ts`
- [x] `src/app/api/admin/gems/export/route.ts`
- [x] `src/app/api/admin/imports/[id]/file/route.ts`
- [x] `src/app/api/admin/imports/route.ts`
- [x] `src/app/api/admin/imports/template/route.ts`
- [x] `src/app/api/admin/media/[id]/file/route.ts`
- [x] `src/app/api/admin/media/[id]/upload/route.ts`
- [x] `src/app/api/contact/route.ts`
- [x] `src/app/api/counts/route.ts`
- [x] `src/app/api/gems/[slug]/report/route.ts`
- [x] `src/app/api/gems/route.ts`
- [x] `src/app/api/quotations/route.ts`

### src/app/dev (3 of 3)

- [x] `src/app/dev/components/demo-gem.ts`
- [x] `src/app/dev/components/page.dev.tsx`
- [x] `src/app/dev/components/preview.tsx`

### src/app/photos (1 of 1)

- [x] `src/app/photos/[file]/route.ts`

### src/components (3 of 3)

- [x] `src/components/currency.tsx`
- [x] `src/components/measure.tsx`
- [x] `src/components/message-page.tsx`

### src/components/admin (28 of 28)

- [x] `src/components/admin/admin-shell.tsx`
- [x] `src/components/admin/category-manager.tsx`
- [x] `src/components/admin/content/content-editor.tsx`
- [x] `src/components/admin/content/fields.tsx`
- [x] `src/components/admin/content/item-list.tsx`
- [x] `src/components/admin/enquiries/enquiry-controls.tsx`
- [x] `src/components/admin/enquiries/new-enquiries.tsx`
- [x] `src/components/admin/gems/conflict-notice.tsx`
- [x] `src/components/admin/gems/gem-editor.tsx`
- [x] `src/components/admin/gems/listing-controls.tsx`
- [x] `src/components/admin/media/asset-list.tsx`
- [x] `src/components/admin/media/asset-review.tsx`
- [x] `src/components/admin/media/gallery-editor.tsx`
- [x] `src/components/admin/media/gem-media.tsx`
- [x] `src/components/admin/media/labels.ts`
- [x] `src/components/admin/media/send-file.ts`
- [x] `src/components/admin/media/uploader.tsx`
- [x] `src/components/admin/media/use-task.ts`
- [x] `src/components/admin/privacy-controls.tsx`
- [x] `src/components/admin/report-parts.tsx`
- [x] `src/components/admin/settings-form.tsx`
- [x] `src/components/admin/sign-in-form.tsx`
- [x] `src/components/admin/sign-out-button.tsx`
- [x] `src/components/admin/transfers/transfer-controls.tsx`
- [x] `src/components/admin/transfers/transfer-rows.tsx`
- [x] `src/components/admin/transfers/upload-form.tsx`
- [x] `src/components/admin/use-unsaved-warning.ts`
- [x] `src/components/admin/when-ready.tsx`

### src/components/catalogue (2 of 2)

- [x] `src/components/catalogue/filter-panel.tsx`
- [x] `src/components/catalogue/sort-menu.tsx`

### src/components/content (2 of 2)

- [x] `src/components/content/owner-page.tsx`
- [x] `src/components/content/page-content.tsx`

### src/components/enquiry (4 of 4)

- [x] `src/components/enquiry/contact-form.tsx`
- [x] `src/components/enquiry/form-parts.tsx`
- [x] `src/components/enquiry/quotation-form.tsx`
- [x] `src/components/enquiry/use-enquiry.ts`

### src/components/gem (9 of 9)

- [x] `src/components/gem/gallery-frame.tsx`
- [x] `src/components/gem/gem-card.tsx`
- [x] `src/components/gem/gem-detail.tsx`
- [x] `src/components/gem/gem-facts.tsx`
- [x] `src/components/gem/gem-gallery.tsx`
- [x] `src/components/gem/photo-viewer.tsx`
- [x] `src/components/gem/price.tsx`
- [x] `src/components/gem/status-label.tsx`
- [x] `src/components/gem/use-swipe.ts`

### src/components/home (3 of 3)

- [x] `src/components/home/opening.tsx`
- [x] `src/components/home/sections.tsx`
- [x] `src/components/home/stone-drawing.tsx`

### src/components/saved (6 of 6)

- [x] `src/components/saved/comparison.tsx`
- [x] `src/components/saved/list-parts.tsx`
- [x] `src/components/saved/save-controls.tsx`
- [x] `src/components/saved/saved-count.tsx`
- [x] `src/components/saved/saved-gems.ts`
- [x] `src/components/saved/wishlist.tsx`

### src/components/site (11 of 11)

- [x] `src/components/site/breadcrumbs.tsx`
- [x] `src/components/site/contact-details.tsx`
- [x] `src/components/site/json-ld.tsx`
- [x] `src/components/site/logo-drawing.tsx`
- [x] `src/components/site/logo.tsx`
- [x] `src/components/site/mobile-menu.tsx`
- [x] `src/components/site/nav-link.tsx`
- [x] `src/components/site/search-form.tsx`
- [x] `src/components/site/site-footer.tsx`
- [x] `src/components/site/site-header.tsx`
- [x] `src/components/site/site-shell.tsx`

### src/components/ui (8 of 8)

- [x] `src/components/ui/button.ts`
- [x] `src/components/ui/drawer.tsx`
- [x] `src/components/ui/feedback.tsx`
- [x] `src/components/ui/filters.tsx`
- [x] `src/components/ui/form.tsx`
- [x] `src/components/ui/icon.tsx`
- [x] `src/components/ui/keep-focus-inside.ts`
- [x] `src/components/ui/link-pending.tsx`

### src/fonts (5 of 5)

- [x] `src/fonts/cormorant-garamond.LICENSE.txt`
- [x] `src/fonts/cormorant-garamond.woff2`
- [x] `src/fonts/index.ts`
- [x] `src/fonts/source-sans-3.LICENSE.txt`
- [x] `src/fonts/source-sans-3.woff2`

### src/lib (25 of 25)

- [x] `src/lib/admin.ts`
- [x] `src/lib/catalogue.ts`
- [x] `src/lib/content.ts`
- [x] `src/lib/countries.ts`
- [x] `src/lib/currency.ts`
- [x] `src/lib/decimal.ts`
- [x] `src/lib/enquiry.ts`
- [x] `src/lib/gem-form.ts`
- [x] `src/lib/gem-input.ts`
- [x] `src/lib/gem-list.ts`
- [x] `src/lib/gem.ts`
- [x] `src/lib/inbox.ts`
- [x] `src/lib/measure.ts`
- [x] `src/lib/media.ts`
- [x] `src/lib/money.ts`
- [x] `src/lib/privacy.ts`
- [x] `src/lib/report.ts`
- [x] `src/lib/saved.ts`
- [x] `src/lib/seo.ts`
- [x] `src/lib/settings.ts`
- [x] `src/lib/site.ts`
- [x] `src/lib/starting-pages.ts`
- [x] `src/lib/time.ts`
- [x] `src/lib/transfer.ts`
- [x] `src/lib/zod-in-browser.ts`

### src/server (21 of 21)

- [x] `src/server/README.md`
- [x] `src/server/action-result.ts`
- [x] `src/server/catalogue-cache.ts`
- [x] `src/server/catalogue.ts`
- [x] `src/server/content.ts`
- [x] `src/server/currency.ts`
- [x] `src/server/database.ts`
- [x] `src/server/enquiries.ts`
- [x] `src/server/enquiry-request.ts`
- [x] `src/server/env.ts`
- [x] `src/server/gems.ts`
- [x] `src/server/indexes.ts`
- [x] `src/server/log.ts`
- [x] `src/server/measure.ts`
- [x] `src/server/operations.ts`
- [x] `src/server/photos.ts`
- [x] `src/server/public-content.ts`
- [x] `src/server/public-gem.ts`
- [x] `src/server/rate-limit.ts`
- [x] `src/server/reports.ts`
- [x] `src/server/settings.ts`

### src/server/admin (16 of 16)

- [x] `src/server/admin/access.ts`
- [x] `src/server/admin/business-report.ts`
- [x] `src/server/admin/categories.ts`
- [x] `src/server/admin/content.ts`
- [x] `src/server/admin/credentials.ts`
- [x] `src/server/admin/enquiries.ts`
- [x] `src/server/admin/gem-views.ts`
- [x] `src/server/admin/gems.ts`
- [x] `src/server/admin/inbox.ts`
- [x] `src/server/admin/media.ts`
- [x] `src/server/admin/privacy.ts`
- [x] `src/server/admin/route.ts`
- [x] `src/server/admin/session.ts`
- [x] `src/server/admin/settings.ts`
- [x] `src/server/admin/stock.ts`
- [x] `src/server/admin/transfers.ts`

### src/server/media (5 of 5)

- [x] `src/server/media/blob-files.ts`
- [x] `src/server/media/complete.ts`
- [x] `src/server/media/database-files.ts`
- [x] `src/server/media/inspect.ts`
- [x] `src/server/media/storage.ts`

### src/server/models (15 of 15)

- [x] `src/server/models/admin-session.ts`
- [x] `src/server/models/asset.ts`
- [x] `src/server/models/category.ts`
- [x] `src/server/models/content.ts`
- [x] `src/server/models/daily-count.ts`
- [x] `src/server/models/enquiry.ts`
- [x] `src/server/models/fields.ts`
- [x] `src/server/models/file-chunk.ts`
- [x] `src/server/models/gem.ts`
- [x] `src/server/models/inventory-event.ts`
- [x] `src/server/models/privacy-event.ts`
- [x] `src/server/models/rate-count.ts`
- [x] `src/server/models/redirect.ts`
- [x] `src/server/models/store-settings.ts`
- [x] `src/server/models/transfer.ts`

### src/server/spreadsheet (5 of 5)

- [x] `src/server/spreadsheet/cells.ts`
- [x] `src/server/spreadsheet/csv.ts`
- [x] `src/server/spreadsheet/file.ts`
- [x] `src/server/spreadsheet/send.ts`
- [x] `src/server/spreadsheet/workbook.ts`

### tests/e2e (23 of 23)

- [x] `tests/e2e/admin.spec.ts`
- [x] `tests/e2e/catalogue.spec.ts`
- [x] `tests/e2e/content.spec.ts`
- [x] `tests/e2e/demo.spec.ts`
- [x] `tests/e2e/enquiries.spec.ts`
- [x] `tests/e2e/gem-detail.spec.ts`
- [x] `tests/e2e/home.spec.ts`
- [x] `tests/e2e/imports.spec.ts`
- [x] `tests/e2e/inventory.spec.ts`
- [x] `tests/e2e/layout.spec.ts`
- [x] `tests/e2e/media.spec.ts`
- [x] `tests/e2e/pages.spec.ts`
- [x] `tests/e2e/preview.spec.ts`
- [x] `tests/e2e/privacy.spec.ts`
- [x] `tests/e2e/reports.spec.ts`
- [x] `tests/e2e/saved.spec.ts`
- [x] `tests/e2e/search.spec.ts`
- [x] `tests/e2e/security.spec.ts`
- [x] `tests/e2e/seo.spec.ts`
- [x] `tests/e2e/sign-in.ts`
- [x] `tests/e2e/smoke.spec.ts`
- [x] `tests/e2e/storefront.ts`
- [x] `tests/e2e/test.ts`

### tests/integration (20 of 20)

- [x] `tests/integration/admin-access.test.ts`
- [x] `tests/integration/admin-input.test.ts`
- [x] `tests/integration/backup.test.ts`
- [x] `tests/integration/blob-files.test.ts`
- [x] `tests/integration/catalogue.test.ts`
- [x] `tests/integration/config.test.ts`
- [x] `tests/integration/content.test.ts`
- [x] `tests/integration/database.test.ts`
- [x] `tests/integration/enquiries.test.ts`
- [x] `tests/integration/inbox.test.ts`
- [x] `tests/integration/inventory-tools.test.ts`
- [x] `tests/integration/inventory.test.ts`
- [x] `tests/integration/isolation.test.ts`
- [x] `tests/integration/media.test.ts`
- [x] `tests/integration/privacy.test.ts`
- [x] `tests/integration/reports.test.ts`
- [x] `tests/integration/samples.test.ts`
- [x] `tests/integration/saved.test.ts`
- [x] `tests/integration/search.test.ts`
- [x] `tests/integration/transfers.test.ts`

### tests/load (1 of 1)

- [x] `tests/load/catalogue.ts`

### tests/setup (8 of 8)

- [x] `tests/setup/admin-server.ts`
- [x] `tests/setup/admin.ts`
- [x] `tests/setup/catalogue.ts`
- [x] `tests/setup/database.ts`
- [x] `tests/setup/enquiry.ts`
- [x] `tests/setup/mongo.ts`
- [x] `tests/setup/no-production.ts`
- [x] `tests/setup/service-env.ts`

### tests/unit (22 of 22)

- [x] `tests/unit/__snapshots__/spreadsheet.test.ts.snap`
- [x] `tests/unit/admin-guard.test.ts`
- [x] `tests/unit/catalogue.test.ts`
- [x] `tests/unit/config-rules.test.ts`
- [x] `tests/unit/content.test.ts`
- [x] `tests/unit/credentials.test.ts`
- [x] `tests/unit/currency.test.ts`
- [x] `tests/unit/enquiry.test.ts`
- [x] `tests/unit/gem-form.test.ts`
- [x] `tests/unit/gem-rules.test.ts`
- [x] `tests/unit/handover.test.ts`
- [x] `tests/unit/inbox.test.ts`
- [x] `tests/unit/log.test.ts`
- [x] `tests/unit/media-files.test.ts`
- [x] `tests/unit/money.test.ts`
- [x] `tests/unit/pictures.test.ts`
- [x] `tests/unit/report.test.ts`
- [x] `tests/unit/saved.test.ts`
- [x] `tests/unit/seo.test.ts`
- [x] `tests/unit/settings.test.ts`
- [x] `tests/unit/site.test.ts`
- [x] `tests/unit/spreadsheet.test.ts`
