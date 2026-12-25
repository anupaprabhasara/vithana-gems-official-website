# Looking after the site

For the maintainer. State of 2026-12-25. The owner's side is in `OWNER-GUIDE.md`; what exists and how it is proved is in `INVENTORY.md`.

**Launch status: PENDING.** No approved release exists, but an empty copy is public at `www.vithanagems.com`, and pushes to `main` are deployed. Read `RELEASE.md` before anything else. **Until automatic releases are switched off, a push is a release.**

## Services and who owns them

Never write a password, key or connection address into this table. The repository is public.

| Service | For | Known today | Account holder, recovery contact |
| --- | --- | --- | --- |
| Porkbun | Domain `vithanagems.com`, DNS | Registered 2026-12-24, **expires 2027-12-24**. Automatic renewal: not known | To be filled in privately |
| Vercel | Host, certificate, logs, Blob store | Account `anupaprojects`, project `vithana-gems-official-website`. Plan and limits not known | To be filled in privately |
| MongoDB Atlas | Records, sessions, limits | One database is used from the development computer. Which one the public copy uses is not known | To be filled in privately |
| GitHub | Code and automatic tests | `anupaprabhasara/vithana-gems-official-website`, public | To be filled in privately |

Each account needs a second factor and a second way in that does not depend on one phone.

**Four secret settings**, kept in Vercel and a password manager: `MONGODB_URI`, `ADMIN_PASSWORD_HASH`, `ADMIN_TOTP_SECRET`, `BLOB_PRIVATE_READ_WRITE_TOKEN`. Preview and live never share one. `pnpm config:check` tests them without showing them. How to replace each is in `RECOVERY.md`, "A key or password leaked".

## Changing the site

1. Read `BRIEF.md`, then the guides in `node_modules/next/dist/docs/`. Work on a branch.
2. Run the checks in `QA.md`, "Run it again". Wait for all four jobs on GitHub. A test that fails now and then is a fault to look into, not to repeat until it passes.
3. New fields or indexes: only add, so that the older version still works. `pnpm db:live indexes --from-env` adds and never drops.
4. Back up, then release and check as in `RELEASE.md`. Note the version that was live before.
5. Look at the logs and one page of each kind for the first quarter of an hour.

**Going back:** `RELEASE.md`, "Rollback". Roll back the version, never the database.

## Watching it

There is no alarm: no service watches the site, and it sends no email. This is a decision, since any further service needs the owner's approval. What exists:

| Look at | For |
| --- | --- |
| Vercel, Logs | The messages below. They hold no personal details |
| Vercel, Usage and Spend Management | Costs, and whether the site was paused |
| Atlas, Metrics and alerts of the project | Connections, storage, slow queries, as far as the plan shows them |
| `/admin/reports` | Page speed of real visitors, and answer times |
| GitHub, Actions | Failed tests |

| Message in the log | Means |
| --- | --- |
| `An enquiry could not be saved.` | **Act at once.** The visitor was told that nothing is confirmed |
| `The published pages`, `The site content`, `The store settings could not be read.` | The database cannot be reached. Visitors see standard texts |
| `A gem address could not be checked.` | The same, on a stone's page |
| `A photograph` or `A report could not be read.` | Vercel Blob or its key |
| `Sign-in failed.` | A fault, not a wrong password. Look at the database |
| `An administrator action failed.` | Something the owner tried was not saved |

## Troubleshooting

### Enquiries are missing

1. Did the visitor get a reference (`Q-` or `M-`)? Search for it in **Enquiries**, and look in both lists with **Status** and **Follow-up** on **Any**. Without a reference nothing was saved.
2. The search does not cover names or email addresses. That is on purpose.
3. Check that Vercel's production settings name the live database. A preview or `pnpm dev` with another address shows another inbox.
4. Look for `An enquiry could not be saved.` in the log around that time, then at the Atlas status, its access list, the password and the storage limit.
5. Refused on purpose: the stone was not available, the price had changed, the hourly limit was reached (20 for one network address, 10 for one email address), or a program filled in the hidden field. The visitor sees the reason. If the host reports one address for everybody, all visitors share one limit: see "Network addresses" in `SECURITY.md`.
6. Duplicates mean that the unique index is missing. Run `pnpm config:check live --connect`.

### A listing is out of date

Prices and availability are read from the database for each request. Nothing public is cached except pictures.

1. Reload. A page left open keeps what it had, but a request sent from it is checked again.
2. Was **Save changes** used, or for texts **Publish** and not only **Save draft**?
3. Is it the right site and database? See point 3 above.
4. **A photograph** may be kept for five minutes by browsers, and resized copies for several hours on the server.
5. **Search engines and link previews** keep their own copy for days. Facebook's Sharing Debugger refreshes one.
6. Is the version live that you think? Compare the deployment in Vercel with `git log`.

### The site is slow

Compare `/admin/reports` with the measurements in `QA.md`. Then look at the region: site, database and files belong in the same place. Next, slow queries in Atlas. Repeat `pnpm test:load` after changes of the catalogue. Above some 20,000 stones the counts and similar stones need another design.

### Nobody can sign in

`ADMIN-ACCESS.md`, "Recovery". Check the clock of the phone first, then both `ADMIN_` settings.

### Only an error page

503 with `DEPLOYMENT_PAUSED` means that the project was paused, by hand or by the spending limit. A certificate or name error means domain or DNS: see below.

## Domain

Monthly, and after every change:

```bash
curl -sI http://vithanagems.com        # leads to the preferred address over https
curl -sI https://www.vithanagems.com
dig +short NS vithanagems.com          # Porkbun's servers
dig +short MX vithanagems.com          # mail, if there is any: leave it alone
echo | openssl s_client -connect vithanagems.com:443 -servername vithanagems.com 2>/dev/null | openssl x509 -noout -enddate
```

Vercel renews the certificate itself. On 2026-12-25 it was valid until 2027-03-25. Browsers remember for a year that this site is HTTPS only, so it cannot go back to `http`. On the public address there must be no `X-Robots-Tag: noindex`; on every other there must be.

## Personal data

| Task | How |
| --- | --- |
| One person asks for removal | **Remove personal details** on each of their requests; testimonials as in `SECURITY.md` |
| Older requests | **Personal data**, once the period is confirmed in **Settings**. A person presses the button; nothing runs by itself |
| Backups | They still hold what was removed. Delete old ones, and repeat removals after a restore |
| Logs | Do not add personal details. Use `logFailure` |
| A possible leak | `RECOVERY.md`, "A key or password leaked", then legal advice |

Who answers such requests and how the person is recognised is still the owner's decision.

## Backups

`RECOVERY.md` has the commands and the way back. Suggested: weekly, before each import and each release, the last four kept, encrypted, away from this computer. A backup counts only after a trial restore. **The real database and file store have never been backed up by this project.**

## Renewals and costs

| What | When | Check |
| --- | --- | --- |
| Domain | Before 2027-12-24. Look in October | Automatic renewal is on, the card is valid, and the owner's email address there works |
| Vercel | Monthly | Usage and the spending limit. A shop may not use the free plan |
| Atlas | Monthly | Plan, storage, connections. A site process opens up to 7. The free plan pauses when idle and has no dependable backup |
| Blob | Monthly | Storage and traffic. **Unused files** under **Media** can be deleted by the owner |

Expected in all: about $28 to $50 a month on the recommended plans, as estimated in `LAUNCH.md`. Nothing was bought by this project. Compare with the invoices.

## Updating packages

Monthly, and at once for a security notice:

```bash
pnpm audit
pnpm outdated
```

On 2026-12-25: no known vulnerabilities, and everything current but TypeScript, which stays at 6.0 until `typescript-eslint` supports a newer one.

- One group at a time, on a branch, with all tests. Versions are exact on purpose.
- **Next.js:** read its upgrade guide. `next dev` rewrites a block in `AGENTS.md`; commit it with the change.
- **`next`, `react`, `mongoose`, `sharp`, `@vercel/blob`, `hucre`** handle requests, pictures and files. Their security updates come first.
- **MongoDB:** tests use 8.0.16, set in `scripts/local-database.ts`. Reports need 7 or newer. Change the tests before Atlas moves to a new major version.
- **Node.js:** 24 or newer; built on 26. Keep the host, `checks.yml` and `package.json` in step.
- The actions in `checks.yml` are fixed to exact versions and need updating by hand.

## Calendar

Dates start with the approved release, so nothing here is due yet and nothing has been measured. Fill in the last column then; an empty line means that it was not done.

### First day

| Check | Good when | Done, by, result |
| --- | --- | --- |
| "Checks after the release" and one test request in `RELEASE.md` | All as described | |
| Inbox, every few hours | Nothing waits unseen | |
| Logs, after 15 minutes, 1 hour and in the evening | None of the messages above | |
| `/admin/reports` | Live figures, not test figures | |
| Backup | Made, and moved to encrypted storage | |
| Spending limit | Set, with a message to the owner | |

### First week

| Check | Good when | Done, by, result |
| --- | --- | --- |
| Inbox and **Time to first answer**, daily | Every request has an answer and a status | |
| Logs, daily | No repeated error | |
| Every link in the header, footer and texts, on a phone | All open | |
| Search Console and link previews (`SEO.md`) | Address accepted, preview right | |
| Trial restore of the first backup | Stones, photographs and one request are there | |
| Usage at Vercel and Atlas | In line with the estimate | |

### Every month

| Check | Good when | Done, by, result |
| --- | --- | --- |
| Inbox: old "New" requests, overdue follow-ups, answer times | None forgotten | |
| **Reports**, page speed | At least 75% good for each measure | |
| Slow searches: open the catalogue with several filters; slow queries in Atlas | No clear change since last month | |
| Broken links: every address in `/sitemap.xml`, and the links in the texts | All answer 200 | |
| Database storage and connections; Blob storage and traffic | Below 80% of the plan | |
| Backups | The last four exist. Every third month one is restored | |
| Packages, domain, certificate, invoices | As above | |
| Older requests under **Personal data** | Handled as the owner decided | |
| Who has access to the four accounts | Only those who should | |

The addresses of the sitemap can be tried with this command, which only reads:

```bash
curl -s https://vithanagems.com/sitemap.xml | grep -oE 'https://[^<]+' | sed 's/&amp;/\&/g' |
  while read -r u; do printf '%s %s\n' "$(curl -sL -o /dev/null -w '%{http_code}' "$u")" "$u"; done
```
