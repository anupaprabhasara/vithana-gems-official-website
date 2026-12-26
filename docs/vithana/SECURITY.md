# Security and privacy

A review of this repository on 2026-12-25, with local test data only. It is not a certificate, a penetration test by an outside party, or legal advice, and it cannot promise that nothing was missed.

## Who may do what

There is one administrator. Everyone else is a stranger, and the rules below hold for every stranger. Access is decided beside the data by `requireAdmin()` or `requireAdminPage()`, never by a hidden link or by `src/proxy.ts`.

| Entrance | Who | What protects it |
| --- | --- | --- |
| Every page under `/admin` but `/admin/sign-in` | Administrator | `requireAdminPage()` first, then `requireAdmin()` in each read |
| Server actions for gems, categories, enquiries, media, imports, content, settings and personal data | Administrator | `requireAdmin()` first, Next.js compares the sending site with ours, Zod or an explicit check on every value, `revision` against overwriting |
| `/api/admin/gems/export`, `/api/admin/imports/template`, `/api/admin/imports/[id]/file` | Administrator | Downloads only, never cached; formula-like text is made harmless |
| `/api/admin/imports` (upload) | Administrator | A content type other sites cannot send; 3 MB; 1,000 stones; no macros or formulas |
| `/api/admin/media/[id]/file` | Administrator | Checked files only; an original is always a download |
| `/api/admin/media/[id]/upload` | Administrator | Only with a local database, for one announced file of one size |
| `/api/admin/enquiries/new` | Administrator | A number only |
| Sign in and out | Everyone | Password and single-use code; 10 attempts an hour from one address, 20 codes an hour in all; closed when a setting is missing |
| `/api/quotations`, `/api/contact` | Everyone | Our own site only, JSON only, 16 KB, exact fields, spam trap; 20 an hour from one address and 10 for one email address. The server sets price, reference, status and dates |
| `/api/counts` | Everyone | Our own site only, three exact shapes, daily totals only |
| `/api/gems` | Everyone | Up to 60 valid IDs; the public form of published stones |
| `/api/gems/[slug]/report`, `/photos/[file]` | Everyone | Approved copies that the server has redrawn, checked for each request |
| Public pages | Everyone | `toPublicGem`, `toPublicPage`, `toPublicBrand` and `toPublicBanners` list each field that may leave |

Searches and filters accept text only, so database operators cannot be passed in. Site texts are plain text, and links accept only our own pages, `https`, `mailto` and `tel`.

## Found and corrected on 2026-12-25

| Impact | Finding | Correction |
| --- | --- | --- |
| High, development only | `pnpm dev` printed the arguments of every server action in the terminal, among them the sign-in password, the code and notes about buyers | Switched off in `next.config.ts`. **Change the password if a terminal log was ever shared** |
| Medium | No browser protections: another site could show the admin area in a frame and lead clicks astray, and nothing limited what an injected script could reach | Content policy, no framing, no type guessing, HTTPS only, and no camera, microphone or location, on every answer |
| Medium | Personal details could not be removed, and names in earlier testimonials stayed for good | **Personal data** in the admin area, see below |
| Medium | No way to back up or restore; some database plans have no backups of their own | `pnpm db:backup` and `pnpm db restore`, see `RECOVERY.md` |
| Low | A failed admin action logged the whole error, which can quote notes and contact details | Only the kind of error and the place in the code are logged (`src/server/log.ts`) |
| Low | Strangers asking for private data addresses caused error 500 and a log entry each time | Answered with 401. Since 2026-12-26 a false or expired cookie gets the same answer; until then it ended in 500, without any data |
| Low | Local data and test results were not named among the files kept out of a deployment | Named in `next.config.ts`; the build did not contain them before either |

A second review on 2026-12-26 sent hostile values to every address and operation. It found five low problems, all corrected; they are listed under Phase 3 in `AUDIT.md`.

Nothing private was found to be readable without signing in. No known vulnerability was reported for the installed packages (`pnpm audit`). No credential was found in the Git history; three lines that look like credentials are made up, in `tests/unit/gem-rules.test.ts`.

## Personal details

Buyers' details are in two places: enquiries, and testimonials with their private notes. Everything else holds stones, texts and totals.

- **One person asks:** open the request and use **Remove personal details**. Name, contact details, country, message, subject, notes and follow-up go for good. Reference, stone, prices, offer, status and dates stay, so the reports still add up. Look for further requests from the same person; the search does not cover names.
- **Older requests:** choose a period under **Settings**. **Personal data** then lists what it covers, as a trial run. Only after you confirm the period in Settings does a button appear that removes the details in the listed requests, up to 100 at a time. A request with a follow-up still to come is left out. Nothing runs by itself.
- **Testimonials:** take the buyer out, publish or withdraw, then delete the earlier versions under **Personal data**. This deletes every earlier version of that page.
- Each removal is recorded with its date, reference and reason, and names nobody.
- Backups made earlier still hold the details. See `RECOVERY.md`.

Spreadsheets hold stones only and are kept with their reviews, because they are needed to undo an import. Daily totals describe nobody and are kept.

## Remaining risks before release

- **Network addresses.** The limits trust the address that the host reports in `x-forwarded-for`. On a host that passes on what visitors claim, somebody could avoid the limit for one address and flood the forms or keep the password check busy. Check this on the chosen host. The limits for one email address and for codes do not depend on it.
- **Floods.** The limits protect the forms, the counts and signing in. Reading pages, photographs and searches has none, so a flood must be stopped at the host. Set its firewall and a spending limit.
- **Inline scripts** stay allowed in the content policy, because Next.js puts them into pages prepared in advance. The policy therefore limits an injected script but does not stop every one. No place was found where a visitor's text becomes markup.
- **Indexes.** The rule that a code works only once and a request is saved only once relies on `pnpm db:indexes --from-env` on the live database.
- **Files are not scanned for viruses.** Visitors receive redrawn images only, but the administrator can download originals.
- **HTTPS only** is remembered by browsers for a year, so the address must keep a valid certificate.
- **One administrator, one key.** Whoever controls the hosting account, MongoDB Atlas or the Blob store can go around all of this. Give each its own strong password and second factor.
- The live services, real devices and an outside review are untested.

## Owner decisions

1. How long buyers' details are kept, with legal advice, and the same sentence in the privacy text.
2. Who answers a person who asks for a copy or the removal of their details, and how that person is recognised.
3. Where backups are kept, who can open them, and for how long.

## Tests

`tests/e2e/security.spec.ts` asks for every private page and address as a stranger, taking the list from the files themselves, so a new page is covered at once. It also repeats a captured server action without the session and from another site, and reads the headers. `tests/unit/admin-guard.test.ts` checks that every operation starts with the guard. `tests/integration/admin-input.test.ts` calls each one as a stranger and with database operators in place of its values. Removal is covered by `tests/integration/privacy.test.ts` and `tests/e2e/privacy.spec.ts`, and backups by `tests/integration/backup.test.ts`.
