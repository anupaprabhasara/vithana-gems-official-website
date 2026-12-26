# Launch checklist

What must be ready before vithanagems.com opens, who does it, and how it is proved. State of 2026-12-25.

**Correction, same day:** an empty copy of the site is already public at `www.vithanagems.com`. A Vercel project is connected to this repository and deploys pushes to `main`. Nobody approved that as a launch. Read `RELEASE.md` first; it goes before anything below that assumes a new project.

What you need to supply is in `INTAKE.md`. The release itself is Part 25 and needs your explicit yes.

## Where it stands

**Ready, with evidence**

| Item | Evidence |
| --- | --- |
| The site works on this computer | `QA.md` |
| Production holds no demo data, test sign-in or development pages | `tests/e2e/smoke.spec.ts` searches the production build for them and asks for the development page |
| Demo data cannot reach a real database | `pnpm db:seed` and `db:reset` refuse every address but a local one (`tests/unit/gem-rules.test.ts`), `pnpm db:trial` every online name but `vithana_sample` (`tests/unit/trial.test.ts`, `tests/integration/trial.test.ts`), and `pnpm config:check` stops at sample records in any collection (`tests/integration/config.test.ts`) |
| Settings can be checked without showing them | `pnpm config:check`, tested in `tests/unit/config-rules.test.ts` and `tests/integration/config.test.ts` |
| A database user limited to one database is enough | Tried with a real MongoDB with sign-in: indexes, requests and pages work, and a backup needs reading only |
| A stone cannot go public without an approved cover and both prices | `tests/integration/inventory-tools.test.ts` |
| Backup and restore | Rehearsed with demo data (`RECOVERY.md`) |
| The owner can try the finished site on this computer | `pnpm demo` and the list in `ACCEPTANCE.md` |

**Release-critical: the site must not open without these**

| # | Missing | Who | Proved by |
| --- | --- | --- | --- |
| 1 | Approval of the host | Owner | Decision written below |
| 2 | Live database, file store and sign-in, separate from every test | Owner, with help | `pnpm config:check live --connect` shows nothing under "Must be corrected" |
| 3 | At least one real stone with approved photographs and both prices | Owner | The stone is published on the live site |
| 4 | Public contact details, and who answers requests | Owner | Content, Brand and contact details, is published |
| 5 | Our Story, Buying Guide, Authenticity, FAQ, Shipping and Returns, Privacy, Terms | Owner, with legal advice for the last three | "Before the site opens" in Content is empty |
| 6 | The four shop choices and the retention period | Owner | Each is ticked in Settings |
| 7 | A tried-out backup of the real services | Owner, with help | A restore as in `RECOVERY.md` |
| 8 | Checks on the real host: visitor addresses, public name, upload, sign-in | Whoever sets it up | "Test the preview" below |
| 9 | Your acceptance of the version to release | Owner | The decision at the end of `ACCEPTANCE.md` is filled in |
| 10 | Access to the domain vithanagems.com | Owner | The owner can sign in where it was registered |
| 11 | A search for trademarks similar to the approved logo | Owner, with advice if needed | Its date and result are in the private copy of `INTAKE.md` |

**Can follow later**

- The owner's own home page photograph and story. The site itself lists the photograph as missing, but a stone stands in for it.
- Testimonials, banners, laboratory reports for each stone.
- Search Console and link previews (`SEO.md`), which need the open site.

## 1. Choose the host

Prices are from the providers' own pages, read on 2026-12-25, in US dollars before tax. Check them again before paying.

| | Vercel Pro | Render | Railway |
| --- | --- | --- | --- |
| Monthly cost | $20, with $20 of usage included | $25 for 2 GB of memory ($7 for 512 MB), no fee for the small workspace | From $5 or $20, then usage: about $10 for each GB of memory and $20 for each processor |
| Largest request | 4.5 MB | Not stated in the pages read | Not stated in the pages read |
| Visitor's network address | Vercel says it overwrites `x-forwarded-for` to prevent made-up addresses | Not found in its documentation; must be tried | Gives it as `X-Real-IP`; our limits read `x-forwarded-for`, so the code would need a change |
| Near Sri Lanka | Mumbai, Singapore | Singapore | Singapore |
| Fixed addresses for the database's access list | $100 a month | Shared ranges included; own addresses $100 a month | On the $20 plan; may be shared with other customers |
| Protected previews | Yes, included | Previews exist; protection not checked | Not checked |

Our requests fit into 4.5 MB: a spreadsheet is at most 3 MB, and photographs go straight to the file store. Larger answers are sent as streams, which Vercel exempts from its limit.

**Recommendation: Vercel Pro.**

- It is the only one of the three that documents the protection our hourly limits rely on.
- The file store is at Vercel already, so there is one account fewer.
- Vercel's terms allow its free plan "for your personal or non-commercial use" only. A shop therefore needs Pro for the file store too, and another host would come on top.

Its main drawback is the price of fixed addresses; see "Access list" below. The usage above $20 is billed on demand, so set a limit first.

**Owner's decision: open.** Write the chosen host and the date here.

### What it costs in all

| Service | Suggested | Each month |
| --- | --- | --- |
| Host | Vercel Pro, one person | $20 |
| Files | Vercel Blob, private, in Mumbai: $0.025 for each GB stored, $0.067 for each GB sent, $5 for a million writes, $0.40 for a million reads | Counts towards the $20 included. 500 stones with 5 photographs of about 10 MB each, copies included, are 25 GB, or about $0.63 of storage |
| Live database | Atlas Flex: 5 GB, 8 daily backups, up to 500 operations a second | $8 to $30, by use |
| Preview database | Atlas Free: 0.5 GB. Paused after 30 days without use | $0 |
| Domain | Registered at Porkbun until 2027-12-24 | Not known |

So about **$28 to $50 a month**, without the domain, tax or unusual traffic. Resizing photographs is billed by use as well and is not estimated here. Do not use the free Atlas plan for the live shop: Atlas gives no dependable backup for it, and pauses it when idle. The smallest dedicated plan starts at about $57 and is not needed at the start.

## 2. Local: this computer

1. Follow "Start locally" and "Local database" in `README.md`. No account is needed.
2. Run `pnpm config:check`. It reads `.env.local`.

`.env.local` on this computer now leads to an online database, so anything changed under `pnpm dev` is changed there. Before launch, point it to the local database.

## 3. Preview: a private copy for trying out

Do this first, with made-up or approved draft material only and never with a real buyer's details. It proves the setup that the live site will repeat. This is Part 24.

**Region.** Put the site, the database and the file store in the same place: Mumbai, or Singapore if Atlas does not offer the chosen plan in Mumbai. The place of a file store cannot be changed later. An existing store must be checked first.

**MongoDB Atlas**

1. Create a project of its own for the preview, with one Free cluster on AWS.
2. Database Access: add a user with a long generated password. Under **Specific Privileges** choose `readWrite` on the database `vithana_preview`, with no built-in role, and restrict it to this cluster. This is all that the site needs, also for creating indexes.
3. Access list: Vercel's addresses change, so either allow `0.0.0.0/0`, or pay $100 a month for fixed ones. With `0.0.0.0/0` anybody may knock, and the password alone keeps them out: 40 random characters or more, used nowhere else. For your own computer add a temporary entry instead.
4. Copy the `mongodb+srv://` address and write the database's name before the `?`: `...mongodb.net/vithana_preview?...`

**File store.** As in `MEDIA.md`: a **private** Blob store in the chosen region, connected to the preview environment only.

**Sign-in.** Run `pnpm admin:setup`. It gives new values each time; never copy them from another stage.

**Check the values before they go to the host**

1. Write the four settings of `.env.example` into a file named `.env.preview.private`. Git ignores it, and Next.js does not read it.
2. `pnpm db:preview indexes --from-env`
3. `pnpm config:check preview --connect`. It reads only and shows no values. "Must be corrected" has to be gone.
4. Keep the values in a password manager and delete the file.

**Vercel**

1. Take the Pro plan. Under Spend Management set an amount and switch on pausing, because by itself it only sends a message. A paused site is closed until you open it again.
2. Create the project. Framework: Next.js. Build command, output and install command: leave the defaults. Node.js: 26.x.
3. Function region: Mumbai (`bom1`) or Singapore (`sin1`), as above. The default is in the United States.
4. Environment variables, for **Preview** only and marked as secret: the four settings, and `ENABLE_EXPERIMENTAL_COREPACK` with the value `1`, so that the build uses exactly our version of pnpm.
5. Deployment Protection: keep "Standard Protection" with Vercel Authentication, so only people of your account can open the preview.
6. **Do not connect the GitHub repository to the preview's project.** The existing Vercel project is connected, and pushes to `main` become public there; how to stop that is in `RELEASE.md`. Whoever has no use for Netlify should remove its app under GitHub, Settings, Applications.

**The commands**

Not run yet: they need the approved host, an account and your yes. They follow Vercel's documentation of 2026-12-25. A fresh copy is used, so that no private file of this folder can be sent along.

```bash
git clone https://github.com/anupaprabhasara/vithana-gems-official-website.git ../vithana-preview
cd ../vithana-preview && git checkout <approved version>
npx vercel login
npx vercel link                       # a new project, not the existing one; do not connect Git

# Each asks for its value and does not show it
npx vercel env add MONGODB_URI --environment preview --sensitive
npx vercel env add ADMIN_PASSWORD_HASH --environment preview --sensitive
npx vercel env add ADMIN_TOTP_SECRET --environment preview --sensitive
npx vercel env add BLOB_PRIVATE_READ_WRITE_TOKEN --environment preview --sensitive

npx vercel deploy                     # the first one: see below
npx vercel deploy                     # the preview; prints its private address
```

**The first deployment is always "production"**, whatever the command says, and so is the next one after all have been deleted. That is why the four settings belong to Preview only: the first deployment then opens as an empty shop, without a database, sign-in or stones, on an address of Vercel that tells search engines to stay away. It is public all the same, so it needs your yes as well. The variable `ENABLE_EXPERIMENTAL_COREPACK` from step 4 must be set for Preview **and** Production before it, or this build may use another version of pnpm. Set the region (step 3) before it too. Never attach the domain at this stage.

After the second command, open its address in a private window. Vercel must ask you to sign in. If the shop appears at once, stop and correct step 5.

### Test the preview

No customer data is needed. Use made-up names and addresses ending in `example.com`.

| What | How | Must happen |
| --- | --- | --- |
| Settings | `pnpm config:check preview --connect` | Nothing to correct |
| Not in search | Look at the headers of any page | `X-Robots-Tag: noindex, nofollow` |
| Sign-in | A real authenticator app; then a wrong code; then sign out | Works; refused; closed again |
| Upload | The checklist in `MEDIA.md` | Every line passes |
| Made-up network address | 21 contact messages within one hour of the clock (not across a full hour), each with another email address and another invented `x-forwarded-for` | The 21st is refused. If not, the limits do not protect |
| A quotation | Ask for one, find it in Enquiries, remove its details | Saved once; removed |
| Reports page | `/admin/reports` | Opens. The database function it needs (`$median`) worked on the owner's Atlas cluster on 2026-12-26 (MongoDB 8.0.40). Another cluster may be of another version or plan |
| Import | `samples/sample-stones.xlsx`, then undo it | Works within the time limit |
| Backup | `pnpm db:preview backup --from-env`, then a restore as in `RECOVERY.md` | "Not in the file store" names nothing approved. The backup needs snapshot reads, which also worked on that cluster |

## 4. Live

First clear the online trial, if there is one: `TRIAL.md`, "Handing over to the client".

Only after the preview has passed and you have said yes. This is Part 25.

1. A **second** Atlas project with a Flex cluster, its own user, and the database `vithana_live`. It starts empty: never copy the preview into it.
2. A **second** private Blob store, connected to Production only.
3. New sign-in values from `pnpm admin:setup`. Give the hosting, Atlas and domain accounts strong passwords and second factors as well.
4. Write them into `.env.live.private`, then run `pnpm db:live indexes --from-env` and `pnpm config:check live --connect`. It also refuses anything shared with your other files, demo records, and a database user with too many rights.
5. Set the variables for **Production** only. Enter the approved stones and texts as drafts, look at them, then publish.
6. Before opening: remove trial requests, make a backup with `pnpm db:live backup --from-env`, and restore it once.
7. Domain, redirect from `www` and the checks after opening: `SEO.md` and Part 25. The site must be reached as `vithanagems.com` and the host must pass that name on, or search engines are told to stay away.

For a backup alone, a second database user with only `read` on `vithana_live` is enough and safer to keep at hand.

## Owner decisions

A default in the code is **not** an approval. None of these has been confirmed in the project files.

| Decision | In use until then | Where |
| --- | --- | --- |
| Launch inventory | Individual cut and polished gems only | Settings |
| First currency shown | USD | Settings |
| Phone or WhatsApp number | Required | Settings |
| Sold gems | Last listed price stays visible | Settings |
| How long buyers' details are kept | Until removed by hand | Settings, and the same period in the privacy text |
| How quickly requests are answered | The site promises no time | A sentence in the contact page or FAQ, if wanted |
| Consent | The forms have no tick box, and nothing is stored that would need a cookie banner in our view | Legal advice |
| Who answers requests for removal, and how the person is recognised | Nobody named | Privacy text |
| Where backups are kept, by whom, how long | Suggested: weekly, the last four, encrypted | `RECOVERY.md` |
| Brand | Decided on 2026-12-26: the logo "The Setting" | `LOGO.md` |
| Preferred address: with or without `www` | Without | `SEO.md` |
| Host and monthly budget | None | Section 1 |

## Sources

Vercel: [prices](https://vercel.com/pricing), [terms](https://vercel.com/legal/terms), [function limits](https://vercel.com/docs/functions/limitations), [request headers](https://vercel.com/docs/headers/request-headers), [Blob prices](https://vercel.com/docs/vercel-blob/usage-and-pricing), [prices in Mumbai](https://vercel.com/docs/pricing/regional-pricing/bom1), [private stores](https://vercel.com/docs/vercel-blob/private-storage), [fixed addresses](https://vercel.com/docs/connectivity/static-ips), [protection](https://vercel.com/docs/deployment-protection), [spend management](https://vercel.com/docs/spend-management), [package managers](https://vercel.com/docs/package-managers). Render: [prices](https://render.com/pricing), [addresses](https://render.com/docs/outbound-ip-addresses), [regions](https://render.com/docs/regions). Railway: [prices](https://railway.com/pricing), [network limits](https://docs.railway.com/networking/public-networking/specs-and-limits), [fixed addresses](https://docs.railway.com/networking/static-outbound-ips). Atlas: [prices](https://www.mongodb.com/pricing), [Flex costs](https://www.mongodb.com/docs/atlas/billing/atlas-flex-costs/), [Flex limits](https://www.mongodb.com/docs/atlas/reference/flex-limitations/), [Free limits](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/), [Flex backups](https://www.mongodb.com/docs/atlas/backup/cloud-backup/flex-cluster-backup/), [database users](https://www.mongodb.com/docs/atlas/security-add-mongodb-users/).
