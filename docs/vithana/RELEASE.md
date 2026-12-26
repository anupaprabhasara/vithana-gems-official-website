# Release record

For the owner and whoever carries out the release. State of 2026-12-25, about 22:00 in Sri Lanka.

## Status: PENDING. Not an approved release, but the site is already public

**The approved launch has not happened.** Nobody has signed `ACCEPTANCE.md`, and no yes for the live site is recorded.

**An unapproved copy is open to everybody all the same.** A read-only check found an empty shop at `https://www.vithanagems.com`. Earlier notes in this project said that nothing was deployed. That was wrong: they looked at GitHub's list of deployments, which is empty, and not at the domain or at Vercel's marks on each commit.

| Found | Evidence |
| --- | --- |
| The Vercel project `vithana-gems-official-website` (account `anupaprojects`) is connected to the GitHub repository | Vercel's status on 19 of the 26 commits of `main`: 17 succeeded and the first 2 failed |
| **Pushes to `main` are deployed without anybody's approval, and do not wait for the tests** | Commit `483f25c`: Vercel finished at 16:29:50 UTC, while GitHub's tests were still running |
| The domain leads there | Registered on 2026-12-24 at Porkbun, until 2027-12-24. `www` is an alias to Vercel. HTTPS works |
| Search engines may list it | The pages do not send "noindex", and `robots.txt` allows everything |
| The contact form is open, but there is no privacy page | `/contact` shows the form; `/privacy` and `/terms` answer 404 |
| The two addresses contradict each other | `vithanagems.com` redirects to `www`, while the pages, sitemap and canonical addresses name `vithanagems.com` |
| No stone, demo stone or development page is public | `/gems` says that nothing is listed, the sitemap has three pages, `/dev/components` answers 404 |

Nothing was sent to the live site, and nothing there was changed. Its settings, plan, region, database and file store cannot be seen from outside.

## Decide first

1. **Should the site stay open until the launch?** Recommended: no. Close it in Vercel under Settings, **Deployment Protection**: choose Vercel Authentication for **All Deployments**. Only people of the Vercel account can then open it. The domain stays as it is.
2. **Stop automatic releases.** In Vercel under Settings, Environments, Production, Branch Tracking: switch off **Auto-assign Custom Production Domains**. A push then makes a version that waits until somebody promotes it.

Until step 2 is done, **every push to `main` must be treated as a release**, even one that changes only notes.

## What would be released

| Item | Value | State |
| --- | --- | --- |
| Revision | `483f25ce4fc7dfd57fc0dd2b9d2b590d405bcbf7` on `main` | Candidate, **not approved** |
| Probably live now | The same revision, deployment `DX7hLhsEM7RyHVxqWXaAJMAnhrnA` | Inferred from Vercel's status; the site itself does not name its version |
| Host | Vercel, project named above | In use, but no approval is recorded in `LAUNCH.md` |
| Domain | `vithanagems.com` | Which address is preferred is still open |

**Newer candidate:** the branch `audit/phase-1-baseline` holds the pre-release audit of 2026-12-26 with its corrections. It replaces the revision above once the owner agrees and GitHub's tests have passed on it. Results: `AUDIT.md`, "Results after Phase 8". The owner approved its logo on 2026-12-26; its new texts and screens still need the owner's eyes.

The documents of Parts 25 and 26 and one new test (`tests/unit/handover.test.ts`) came after this revision, in a commit of their own that the owner asked to push to `main`. They change nothing on the site, but Vercel may have deployed that commit as well. The owner approves the newer revision, or this one.

## Checklist before the release

| # | Required | State | What closes it |
| --- | --- | --- | --- |
| 1 | Sign-off by the owner | **Missing** | The decision in `ACCEPTANCE.md`, with the revision |
| 2 | A yes to the live actions | **Missing** | See "The yes that is needed" |
| 3 | Host and plan | **Open** | The decision in `LAUNCH.md`. A shop may not use Vercel's free plan |
| 4 | Automatic releases stopped | **Missing** | "Decide first", step 2 |
| 5 | A database, file store and sign-in for the live site only | **Not proved** | `.env.live.private` does not exist here. Compare the values in Vercel with `.env.local`: they must differ. Then `pnpm config:check live --connect` |
| 6 | Indexes | **Missing in the online database of `.env.local`**, in six collections. Whether the live site uses that database is not known | `pnpm db:live indexes --from-env` |
| 7 | Real stones | **None** | At least one, with approved photographs and both prices |
| 8 | Policies and texts | **None published** | "Before the site opens" in Content is empty |
| 9 | Contact details | **None published** | Content, Brand and contact details |
| 10 | The five shop choices | **None confirmed** | Ticked in Settings |
| 11 | Administrator access | **Not proved.** The sign-in page opens | The owner signs in with a real authenticator app, and signs out |
| 12 | Tests of the exact revision | **Passed here, one failure on GitHub** | See "Evidence". Repeat if the revision changes |
| 13 | A backup that was restored once | **Missing** | `RECOVERY.md`, "Try a restore" |
| 14 | A way back | **Exists, but untried** | "Rollback" below |
| 15 | One preferred address | **Contradiction** | See "Domain" |
| 16 | "Test the preview" in `LAUNCH.md` | **Not done** | Every line passes on a protected address |
| 17 | A search for trademarks similar to the logo | **Not done** | `LOGO.md`, "Rights" |

Rows 5 to 10 describe the database named in `.env.local` where they speak of content. If the live site uses another one, look there as well.

### The yes that is needed

Fill this in, or say the same in plain words. An empty form, a preview or the command `/vithana 25` is not a yes.

| Question | Owner's answer |
| --- | --- |
| Revision to release | |
| Host, plan and monthly limit | |
| May the live database be given its indexes? | |
| May this revision be promoted to `vithanagems.com`? | |
| May domain settings be changed, and which address is preferred? | |
| May one marked test request be sent, and its details removed afterwards? | |
| Name, date and time | |

## Release, once everything above is closed

Not run. Needs `npx vercel login` by somebody with access.

```bash
# 1. The right revision, in a fresh copy
git clone https://github.com/anupaprabhasara/vithana-gems-official-website.git ../vithana-release
cd ../vithana-release && git checkout <approved revision>
npx vercel link                    # choose the existing project

# 2. From the project folder that holds .env.live.private
pnpm config:check live --connect
pnpm db:live backup --from-env     # personal details: move to encrypted storage
pnpm db:live indexes --from-env    # only adds, never drops
pnpm config:check live --connect   # nothing under "Must be corrected"

# 3. Find the version that Vercel built from the approved revision, look at it, release it
npx vercel inspect <address of that deployment>
npx vercel promote <address of that deployment>
```

Write down the address of the version that is live **before** step 3: it is the way back. If settings in Vercel were changed after the version was built, build it again first; a finished version keeps the old settings. A version built for Preview is built anew when promoted, so test it again afterwards.

### Domain

The code uses `https://vithanagems.com`, without `www`. If the owner confirms that, open Settings, Domains in Vercel: remove the redirect from `vithanagems.com`, then set `www.vithanagems.com` to redirect to it. If `www` is preferred instead, `siteOrigin` in `src/lib/site.ts` must change, with its tests, and be released.

The records at Porkbun already lead to Vercel; use only what Vercel shows for this project. The domain had no mail (MX) and no text (TXT) records when checked. If mail is added later, leave its records alone.

### Checks after the release

| Check | Must happen |
| --- | --- |
| `curl -sI http://vithanagems.com` and the `www` address | Leads to the preferred address over HTTPS |
| `curl -sI https://<preferred address>` | 200, security headers, no `X-Robots-Tag` |
| `/`, `/gems`, a stone, `/wishlist`, `/compare`, `/contact` and the eight pages of the owner | Open; `/dev/components` and an unknown address answer 404 |
| `/sitemap.xml`, `/robots.txt` and the canonical address of a page | Name the preferred address and real stones only |
| A photograph and, if there is one, an approved report | Open; a report that is not approved does not |
| `/admin` as a stranger, then sign in and out | Refused; works; closed again |
| Contact form with a wrong email address | Refused with a message; nothing saved |
| Logs in Vercel for the first hour | No repeated errors and no personal details |

**One test request.** On an available stone, with the name `RELEASE TEST - ignore`, an address ending in `example.com` and no offer. Write down the reference. Exactly one request with it must be in Enquiries, and the stone must still be available. Then remove its details with the button on the request. Never change the stock of a real stone for a test.

Then continue with "After launch" in `SEO.md`.

## Rollback

Stop and go back if pages fail, prices or private data are wrong, requests are not saved, or the administrator cannot sign in.

```bash
npx vercel rollback <address of the version noted before the release>
npx vercel rollback status
```

- In Vercel: Deployments, the menu beside the version, **Instant Rollback**. The free plan allows only the version directly before.
- A rollback keeps the settings with which the old version was built. If a password or key was changed since, it still has the old one.
- After it, pushes no longer go live until a version is promoted: `npx vercel promote <address>`.
- **Leave the database alone.** Indexes and new fields do not disturb the older version. Never restore a backup over it, or requests received since are lost.
- If no version is safe: Settings, General, **Pause Project**. Visitors then get an error page (503). **Resume Project** opens it again.
- Afterwards look in Enquiries for requests received during the trouble and answer them.

Earlier versions, newest first. All were built successfully; none was approved, and none has been tried as a way back.

| Revision | Deployment | Note |
| --- | --- | --- |
| `ca08797` | `HSvL9CTJ3NVkoAnCYpcxAEFQZaxD` | Same site code as the candidate. All tests passed on GitHub |
| `30a595c` | `4XgAWXD8akw8efySzLmRYYbF7ts5` | Administrator forms can lose text on a slow connection. Avoid |

## Evidence

All on revision `483f25c`, in clean copies without `.env.local`, on 2026-12-25.

| Check | Result |
| --- | --- |
| Lint, types | Pass |
| Unit tests | 131 passed |
| Integration tests, in two halves at once | 192 passed |
| Production build | Pass |
| Browser tests, in two groups at once | 542 passed, 10 skipped, 0 failed |
| 1,000 and 10,000 stones | Pass; at most 7 database connections, 111 and 61 answers a second |
| **GitHub** | **Not passed.** Three of four jobs passed. In the browser job 541 passed, 10 were skipped and 1 failed |
| `pnpm config:check --connect`, which only reads | `.env.local`: indexes missing in six collections, no stone, no choice confirmed, nine items of content open |
| `pnpm config:check preview` and `live` | Refused: no such settings exist here |

**The failure on GitHub** is "an upload can be cancelled and tried again" in WebKit (`media.spec.ts`, line 80). After **Try again** the screen still said "Cancelled." 20 seconds later. It passed in the full run here. In extra repeats, 102 attempts uploaded the file after **Try again**. Another 15 failed, but not in this way: 11 were refused, most likely because the listing was full of test photographs, and 4 asked for a stone that is not listed). The cause is unknown: a click that was lost, or a fault that needs a slower computer. Nobody loses a file, since the button stays, but a release needs a passed run, or the owner's decision to accept this.

## Record of the release

| Item | Value |
| --- | --- |
| Deployment, time, address | None: no approved release |
| Test request | None sent |
| Rollback used | No |

## Sources

Vercel, read on 2026-12-25: [rollback](https://vercel.com/docs/instant-rollback), [rollback command](https://vercel.com/docs/cli/rollback), [promoting](https://vercel.com/docs/deployments/promoting-a-deployment), [redirects between domains](https://vercel.com/docs/domains/working-with-domains/deploying-and-redirecting), [pausing](https://vercel.com/docs/projects/managing-projects), [protection](https://vercel.com/docs/deployment-protection).
