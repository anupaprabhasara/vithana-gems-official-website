# Vithana Gems

Running the shop: `docs/vithana/OWNER-GUIDE.md`. Looking after the site: `docs/vithana/OPERATIONS.md`. What exists and how it is proved: `docs/vithana/INVENTORY.md`. **A push to `main` may go live at once:** see `docs/vithana/RELEASE.md`.

Gemstone catalogue and quotation site for vithanagems.com. One Next.js project holds both the site and its backend. MongoDB holds records and sign-in sessions, and Vercel Blob holds photographs and reports. No other service is used.

## Start locally

You need Node.js 24 or newer (26 LTS recommended). No accounts are needed.

```bash
npm install --global pnpm@12.30.1   # once
pnpm install
pnpm dev
```

Open http://localhost:3000. To avoid installing pnpm globally, replace `pnpm` with `npx pnpm@12.30.1`.

## Try the finished site

```bash
pnpm build
pnpm demo      # Ctrl+C stops it and discards everything
pnpm demo --full   # the same with every page and screen filled
```

This runs the production build at http://localhost:3102 with made-up stones in a temporary database. Pages, requests and reports start empty, or, with `--full`, filled with samples. It ignores the database in `.env.local`. What to try, and how to sign in: `docs/vithana/ACCEPTANCE.md`.

## Online trial

The same sample shop with the real services, in an Atlas database of its own named `vithana_sample`:

```bash
pnpm db:trial setup   # once: copies .env.local to .env.trial.private with that database name
pnpm db:trial seed    # creates the indexes and adds or restores the sample shop
pnpm trial            # builds and starts the site at http://localhost:3104
pnpm db:trial clear   # deletes the trial's own files from Vercel Blob, then empties the database
```

They refuse every other database name, also on the open connection. A checklist, the limits of the free file store and the handover: `docs/vithana/TRIAL.md`.

## Component preview

With `pnpm dev` running, open http://localhost:3000/dev/components to see the shared components with one made-up stone. It does not exist in production.

## Local database

A real MongoDB runs on your computer. The first start downloads it (about 77 MB); Docker is not needed.

```bash
pnpm db:start     # keep this terminal open; Ctrl+C stops it and keeps the data
pnpm db:indexes   # once, in a second terminal
pnpm db:seed      # adds or restores the sample shop, and also creates the indexes
pnpm db:reset     # empties the local database
```

The sample shop has 58 stones, 36 requests, pages, imports and figures in every state. All of it is made up and says so. The command ends with the number of records in each collection. Repeating it puts the samples back as they were, and leaves your own stones, requests, texts and settings alone. It refuses every database that is not on this computer; only `pnpm db:trial` fills an online one. What the samples cover: `docs/vithana/AUDIT.md`, "Phase 7".

To make the site use it, put this line in `.env.local`, which takes priority over `.env`:

```
MONGODB_URI=mongodb://127.0.0.1:27117/vithana_dev?replicaSet=vithana
```

These commands ignore `.env` files and always use the local address. Seed and reset also refuse any other database.

To create indexes on Atlas, run `pnpm db:preview indexes --from-env` or `pnpm db:live indexes --from-env`, which read the files named under "Environment files". It adds missing indexes and never drops any. An address without a database name uses `vithana`.

## Catalogue

Visitors browse at `/gems`, and each stone has its own page. With the local database running and seeded, open http://localhost:3000/gems. Add `?currency=LKR` or `?currency=USD` to any address to share it in that currency. A visitor's own choice is kept in a cookie named `currency`.

The header search finds a stone by its full ID, by words in its name or by its category. Filters, order and price limits are part of the address, so a filtered list can be bookmarked and shared.

## Wishlist and comparison

Visitors save stones at `/wishlist` and compare up to four at `/compare`, without an account. Both lists stay in the visitor's browser and hold only stone IDs. Photographs, prices and availability are read afresh from `/api/gems` each time.

## Quotation requests and messages

Visitors ask for a quotation on the page of an available stone and send general messages at `/contact`. Both forms need the database. Each request is saved, and the page shows the visitor a reference. The site sends no email. Every admin page shows the number of new requests beside "Enquiries", and the overview starts with new requests and follow-ups that are due. After updating the project, run `pnpm db:indexes` (or `pnpm db:seed`) once, because these records rely on new indexes.

At `/admin/enquiries` the administrator records the status, private notes and a follow-up date, and opens their own mail, phone or WhatsApp with the reference filled in. What the visitor sent never changes. Marking a request as won does not sell the stone: that is a second button on the same page.

`tests/e2e/demo.spec.ts` plays the whole sale of VG-001, from publishing to refusing the next request, as part of `pnpm test:e2e`.

## Reports

The overview at `/admin` shows what waits, the stock, drafts to finish and recent changes. `/admin/reports` shows views, quotations, answer times and page speed for up to a year, in whole Sri Lankan days. Views and speed are our own daily totals in MongoDB, without anything about the visitor. Only the public address with the real database fills the live totals; everything else is kept apart as test figures. The signed-in administrator, known programs and browsers that ask not to be tracked are not counted. After updating the project, run `pnpm db:indexes` once.

## Administrator sign-in

The private area is at `/admin`. Run `pnpm admin:setup` once to make a password and an authenticator key, and put the two settings it prints in `.env.local`. Until then `/admin` refuses everyone, and the rest of the site works as usual. Details and recovery: `docs/vithana/ADMIN-ACCESS.md`.

## Gems and categories

The administrator adds, edits, publishes and archives gems at `/admin/gems`, and arranges categories at `/admin/categories`. New gems are private drafts. Publishing needs a name, an active category, an approved cover and both prices.

## Spreadsheets

At `/admin/imports` the administrator downloads stones as Excel or CSV, and uploads new or changed ones. Every change is reviewed before it is saved, and a finished import can be undone. Guide and practice files: `docs/vithana/SPREADSHEETS.md`. After updating the project, run `pnpm db:indexes` once. `hucre` reads and writes the Excel files on our own server.

## Texts and settings

The administrator edits pages, links, banners, contact details and testimonials at `/admin/content`, and the shop choices at `/admin/settings`. Saving keeps a private draft; publishing shows it to visitors. How to make common changes: `docs/vithana/CONTENT-EDITING.md`. After updating the project, run `pnpm db:indexes` once and restart `pnpm dev`.

## Search engines

The site makes its own `/sitemap.xml`, `/robots.txt`, link previews and structured data. Only `vithanagems.com` may appear in search; every other address, such as a preview, sends "noindex". Rules and the checks after launch: `docs/vithana/SEO.md`.

## Photographs and reports

Files are managed at `/admin/media`. They are stored in Vercel Blob or, with the local database, in that database, where `pnpm db:seed` adds labelled stand-in pictures. Limits, review steps and the Blob setup: `docs/vithana/MEDIA.md`.

## Personal data, security and backups

At `/admin/privacy` and on each request the administrator removes buyers' details for good. `pnpm db:backup` saves the database and files named in `.env.local`, and `pnpm db restore <folder>` tries a backup out in a separate local database. After updating the project, run `pnpm db:indexes` once. See `docs/vithana/SECURITY.md` and `docs/vithana/RECOVERY.md`.

## Environment files

Copy `.env.example` to `.env.local` and fill in values there. Git ignores `.env.local`. Never put real values in `.env.example`.

To test the values without showing them, run `pnpm config:check`. It reads `.env.local`; with `--connect` it also looks at the database, without changing anything. `pnpm config:check preview` and `pnpm config:check live` read `.env.preview.private` and `.env.live.private` and apply the stricter rules of a public site. `.env.trial.private` belongs to the online trial and is made by `pnpm db:trial setup`. How to set up a preview and the live site: `docs/vithana/LAUNCH.md`.

## Checks

| Command | What it checks |
| --- | --- |
| `pnpm lint` | Code rules |
| `pnpm typecheck` | TypeScript |
| `pnpm test:unit` | `tests/unit` only |
| `pnpm test:integration` | `tests/integration` only, with its own temporary MongoDB |
| `pnpm test:e2e` | Production build, then browser tests in `tests/e2e` |
| `pnpm test:e2e:built` | Browser tests against the existing build |
| `pnpm test:load` | Search and pages with 1,000 and 10,000 stones, against the existing build |
| `pnpm build` | Production build |

Run `pnpm exec playwright install chromium firefox webkit` once before the browser tests, and stop `pnpm dev` first, because the preview tests start their own development server. Tests blank the service variables listed in `.env.example`; unit and integration tests also refuse connections beyond this computer.

GitHub runs the same checks for each push to `main` and each pull request (`.github/workflows/checks.yml`). What is covered, the results and the release checklist: `docs/vithana/QA.md`.

Scope: `docs/vithana/BRIEF.md`. Progress: `docs/vithana/PROGRESS.md`.
