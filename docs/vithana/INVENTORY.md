# What was asked for, where it is, and how it is proved

State of 2026-12-26, branch `audit/phase-1-baseline` after the pre-release audit (`AUDIT.md`). Requirements are those of `BRIEF.md`. Test names are explained in `QA.md`; e2e stands for `tests/e2e/`, integration for `tests/integration/`, unit for `tests/unit/`.

## In short

| | State |
| --- | --- |
| **Works on this computer** | Everything in the tables below, with made-up data |
| **Tested on a private preview** | Nothing. There has never been one |
| **Live** | No approved release. An empty copy, probably of the older revision `483f25c`, is public at `www.vithanagems.com`. Only its public pages were looked at |
| **Blocked** | Launch: sign-off, authorisation, host approval, separate live settings, real stones and texts, a tried backup (`RELEASE.md`) |
| **Open fault** | One browser test failed once on GitHub, for `483f25c`, and could not be repeated since (`RELEASE.md`, "Evidence") |

"Proved" below always means: on this computer. GitHub tests only `main` and pull requests, so it has not yet run the audited code.

## Visitors

| Requirement | Route | Proved by |
| --- | --- | --- |
| Home page | `/` | e2e `home`, `layout` |
| Catalogue with search, filters and order | `/gems` | e2e `catalogue`, `search`; integration `catalogue`, `search`; `tests/load/catalogue.ts` |
| A stone's page: photographs with zoom, facts, similar stones | `/gems/[slug]` | e2e `gem-detail` |
| Optional report, only while approved | `/api/gems/[slug]/report` | e2e `media`, `gem-detail`; integration `media` |
| Logo, approved on 2026-12-26 (`LOGO.md`) | Every page, browser icons, link previews | e2e `smoke` "the logo shows the name", `seo` "the icons are served"; unit `pictures` |
| Two independent prices, never converted | All pages with prices | e2e `catalogue`; integration `inventory`; unit `money`, `currency` |
| Available, Reserved, Sold; sold stones stay public | `/gems/[slug]` | e2e `demo`; integration `inventory-tools` |
| Real sale price never shown | Nowhere asked for | integration `inventory`, `search`; e2e `seo` |
| Wishlist without an account | `/wishlist` | e2e `saved`; unit `saved` |
| Comparison of up to four stones | `/compare` | e2e `saved` |
| Quotation without an account, only for available stones, reserving nothing | `/gems/[slug]`, `/api/quotations` | e2e `enquiries`, `demo`; integration `enquiries` |
| General message | `/contact`, `/api/contact` | e2e `enquiries`, `pages` |
| Our Story, Buying Guide, Authenticity, FAQ, Testimonials, Shipping and Returns, Privacy, Terms | `/about`, `/buying-guide`, `/authenticity`, `/faq`, `/testimonials`, `/shipping-returns`, `/privacy`, `/terms` | e2e `pages`, `content`. Closed until the owner publishes them; **the texts are missing** |
| English only; no accounts, cart, payment or chat | None exist | List of routes in the build |

## Administrator

Steps for each are in `OWNER-GUIDE.md`. On 2026-12-25 a script followed the main path of its sections 1 to 8 on the finished site, and each step worked.

| Requirement | Route | Proved by |
| --- | --- | --- |
| One administrator, password and code | `/admin/sign-in` | e2e `admin`, `security`; integration `admin-access`; unit `admin-guard`, `credentials` |
| Overview | `/admin` | e2e `reports`, `demo` |
| Stones, prices, publication, stock, corrected sales | `/admin/gems`, `/admin/gems/new`, `/admin/gems/[id]` | e2e `inventory`; integration `inventory-tools`; unit `gem-form`, `gem-rules` |
| Categories | `/admin/categories` | e2e `inventory`; integration `inventory-tools` |
| Photographs and reports, reviewed before visitors see them | `/admin/media`, `/admin/gems/[id]/photos` | e2e `media`; integration `media`, `blob-files`. **A real upload to Vercel Blob from a browser is untested** |
| Enquiries, status, notes, follow-up | `/admin/enquiries`, `/admin/enquiries/[reference]` | e2e `demo`, `enquiries`; integration `inbox` |
| Texts, banners, featured stones, testimonials | `/admin/content`, `/admin/content/[key]` | e2e `content`, `pages`; integration `content` |
| Search titles and visibility | The last part of each page in Content | e2e `seo`; unit `seo` |
| Spreadsheets with review and undo | `/admin/imports`, `/admin/imports/[id]` | e2e `imports`; integration `transfers`; unit `spreadsheet` |
| Reports | `/admin/reports` | e2e `reports`; integration `reports`; unit `report` |
| Removal of buyers' details | `/admin/privacy` and each request | e2e `privacy`; integration `privacy` |
| Shop choices | `/admin/settings` | e2e `content`; unit `settings`. **None is confirmed** |

## Operation

| Requirement | Where | Proved by |
| --- | --- | --- |
| Next.js, MongoDB and Vercel Blob only | `package.json`, `.env.example` | Read on 2026-12-25 |
| Phones, keyboard, contrast | All pages | e2e `layout`, `gem-detail`. **Real devices and screen readers are untested** |
| Security headers and limits | `next.config.ts`, `SECURITY.md` | e2e `security`; integration `enquiries`, `admin-access` |
| Sitemap, structured data, link previews | `/sitemap.xml`, `/robots.txt` | e2e `seo`. **Real search engines and WhatsApp are untested** |
| Backup and restore | `RECOVERY.md` | integration `backup`. **Never done with the real services** |
| Online trial with sample data, filled and cleared by command | `pnpm db:trial`, `pnpm trial`, `TRIAL.md` | unit `trial`; integration `trial`, `samples` |
| Settings of each stage | `pnpm config:check` | unit `config-rules`; integration `config` |
| Owner's guide and operation | `OWNER-GUIDE.md`, `OPERATIONS.md` | unit `handover`: the names of buttons and the links are right |

## Where to go on

1. The owner: "Decide first" in `RELEASE.md`, then `ACCEPTANCE.md` and `INTAKE.md`.
2. The next developer: `BRIEF.md`, `PROGRESS.md`, then `OPERATIONS.md`.
3. The remaining checks outside this computer are under "Pending external checks" in `PROGRESS.md`.
