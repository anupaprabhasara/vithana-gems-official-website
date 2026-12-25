# Vithana Gems website build prompts

**vithanagems.com**  /  26 sequential prompts  /  One full-stack Next.js project

Build a gemstone catalogue for one Sri Lankan seller serving local and international buyers. Customers can compare stones in USD or LKR and send a quotation request without an account. The seller handles the sale directly.

## How to run the prompts

1. Open your intended project folder in a coding agent with file and terminal access. Start in an empty folder for a new build or use the existing Vithana Gems repository.
2. Run **Part 01** once. It creates the working app and saves the project brief and progress log. You do not need to upload the original planning documents.
3. Run **one part per turn**, in order, in that same project. Use the two short commands below or paste the complete contents of the relevant numbered file. Review the result and the checks before moving on. A new chat can continue from the saved files.
4. If a check fails, use the repair prompt. If a provider is unavailable, build and test local behaviour and record the missing live check. Keep production blocked until required checks pass.
5. Use **Part 10** for the first working demonstration. Use **Part 24** for client review. **Part 25** contains the separate production release procedure. **Part 26** covers handover, including when release is pending.

## Decisions to keep visible

| Choice | Development setting | Client can change |
| --- | --- | --- |
| Launch inventory | Individual cut and polished gems | Categories and product range |
| First currency shown | USD | LKR |
| Phone or WhatsApp field | Required | Optional when replying by email |
| Sold items | Keep visible with last listed price | Hide the price and keep the listing |

The proposal on file has no recorded selections. Use any later client confirmation in place of these assumptions. These are reversible defaults. The actual negotiated sale price stays private in every case.

## Working stack

- **Confirmed stack** includes Next.js frontend and backend in one project, MongoDB with Mongoose, Vercel hosting with managed data and file storage.
- **Suggested tools** include TypeScript, App Router, Tailwind CSS, MongoDB Atlas, Vercel Blob, Clerk for the single administrator, Resend, Vercel Schedules and Playwright. Inventory, money, authentication and quotation logic remain server-controlled.
- **Launch inputs** include the owner-approved logo, photographs, product data, independent prices, reports, seller contacts, approved business policies and permission to publish any testimonials. Use provider dashboards or private environment settings for credentials. Never paste secret values into prompts.

## Milestones

| Parts | Outcome to inspect |
| --- | --- |
| 01–06 | One administrator can publish a real database record with a reviewed cover photo and two prices. |
| 07–10 | A guest can request a quote. The seller can record an offline sale. Both emails are tested. |
| 11–16 | The owner can edit the site. Visitors can explore the complete public experience. |
| 17–19 | The seller can transfer stock by spreadsheet, read reports and manage search previews. |
| 20–22 | The app has responsive, accessibility, privacy, performance and repeatable browser checks. |
| 23–26 | Content, service setup, private acceptance, authorised release and operating guides are covered. |

## Run from this folder

The prompts live in `.claude/skills/vithana/` inside the project root. Leave them outside `public/`. In Claude Code, `/vithana next` replaces both messages below. The first file handles a folder containing only the prompt pack.

**First message**

```text
In this project folder, read .claude/skills/vithana/parts/01-foundation.md in full. Implement Part 01 only. Make the actual code changes, run the checks and update the progress log. Stop before Part 02.
```

**After each successful part**

```text
Continue the Vithana Gems project in this folder. Read docs/vithana/BRIEF.md and docs/vithana/PROGRESS.md, check the actual repository and review the latest test results. Find the first unfinished part in .claude/skills/vithana/START-HERE.md. Read its numbered file in .claude/skills/vithana/parts/ in full and implement only that part. If the current part has an independent external check pending, keep it on the release checklist and proceed with the next unblocked part. Never skip a broken prerequisite. Follow the release restrictions in the numbered file. Show evidence, update the progress log and stop after one part. Do not start the live release unless I have explicitly authorised it.
```

## Prompt index

| Part | Task | Expected result |
| --- | --- | --- |
| 01 | [Create the full-stack project](parts/01-foundation.md) | A runnable project with a written scope and repeatable checks. |
| 02 | [Build the database and business rules](parts/02-data-model.md) | Consistent prices, inventory states, settings and test data. |
| 03 | [Design the storefront and navigation](parts/03-brand-and-navigation.md) | An identifiable Vithana Gems experience at phone and desktop sizes. |
| 04 | [Secure the single administrator account](parts/04-admin-access.md) | An isolated private area with identity checks on every operation. |
| 05 | [Implement photography and certificate management](parts/05-media.md) | Private originals, approved public images and removable report access. |
| 06 | [Build the seller’s inventory tools](parts/06-inventory.md) | The seller can create, publish, edit, reserve and sell an individual stone. |
| 07 | [Connect the public catalogue and currencies](parts/07-public-catalogue.md) | Real listings, persistent currency selection and current availability. |
| 08 | [Build quotation and contact forms](parts/08-guest-requests.md) | Validated guest requests saved once, including the listed price and offer. |
| 09 | [Deliver confirmation emails and recover failures](parts/09-emails.md) | Two independently tracked emails per request, with safe retries. |
| 10 | [Complete the enquiry inbox and first sales demo](parts/10-inbox.md) | A guest quotation can be followed through to a recorded offline sale. |
| 11 | [Give the seller control over site content](parts/11-content-management.md) | Drafts, previews, publishing and owner-controlled store settings. |
| 12 | [Create the premium Vithana Gems home page](parts/12-homepage.md) | A distinctive photography-led entrance connected to the real inventory. |
| 13 | [Finish search, filtering and sorting](parts/13-search-and-filters.md) | Shareable catalogue results with stable pagination and mobile controls. |
| 14 | [Polish gem detail, zoom and recommendations](parts/14-gallery-and-recommendations.md) | Accurate images, accessible inspection and a clear path to enquire. |
| 15 | [Add guest wishlists and comparison](parts/15-wishlist-and-compare.md) | Buyers can save stones locally and compare up to four at a time. |
| 16 | [Complete the company and buyer information pages](parts/16-information-pages.md) | All public destinations and owner-managed content are connected. |
| 17 | [Build safe Excel and CSV catalogue transfers](parts/17-spreadsheet-tools.md) | Preview, correct and apply bulk listings with a recovery record. |
| 18 | [Build dashboard reporting and follow-up views](parts/18-business-reports.md) | Actionable metrics drawn from real inventory and saved enquiries. |
| 19 | [Set up SEO and link sharing](parts/19-seo.md) | Accurate search previews, canonical URLs and sitemap coverage. |
| 20 | [Refine responsive design, motion and accessibility](parts/20-visual-polish.md) | Visual and interaction checks across the entire site and admin area. |
| 21 | [Review security, privacy and recovery](parts/21-privacy-and-security.md) | Private records stay private and the seller has a recovery procedure. |
| 22 | [Automate end-to-end tests and continuous integration](parts/22-verification.md) | Repeatable release checks that catch broken workflows before deployment. |
| 23 | [Prepare real content and service configuration](parts/23-launch-preparation.md) | A clear list of owner inputs and environment checks before release. |
| 24 | [Prepare a release candidate and client preview](parts/24-preview-and-acceptance.md) | A reviewed change set and a private acceptance test plan. |
| 25 | [Launch the approved production release](parts/25-production.md) | A controlled deployment with domain checks, verification and rollback. |
| 26 | [Deliver the owner guide and operating checklist](parts/26-handover.md) | The seller can operate the store and recover from common problems. |

## Other commands

Use [resume.md](workflows/resume.md) after changing chats, [repair.md](workflows/repair.md) when a check fails, or [verify.md](workflows/verify.md) for a read-only review. The usual continuation message is also in [continue.md](workflows/continue.md).

## Official implementation references

Check the documentation for the selected dependency versions when running a part. These references are for the coding agent and developer.

- [Next.js installation](https://nextjs.org/docs/app/getting-started/installation), [backend patterns](https://nextjs.org/docs/app/guides/backend-for-frontend) and [authentication](https://nextjs.org/docs/app/guides/authentication)
- [Mongoose in Next.js](https://mongoosejs.com/docs/nextjs.html) and [MongoDB transactions](https://www.mongodb.com/docs/manual/core/transactions/)
- [Clerk access restrictions](https://clerk.com/docs/guides/secure/restricting-access) and [server authentication](https://clerk.com/docs/reference/nextjs/app-router/auth)
- [Blob uploads](https://vercel.com/docs/vercel-blob/client-upload), [private files](https://vercel.com/docs/vercel-blob/private-storage), [Vercel Schedules](https://vercel.com/docs/schedules) and [networking](https://vercel.com/docs/networking/static-ips)
- [Resend email retry keys](https://resend.com/docs/dashboard/emails/idempotency-keys)
- [OWASP file handling](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html) and [CSV safety](https://owasp.org/www-community/attacks/CSV_Injection)
- [Playwright browser projects](https://playwright.dev/docs/test-projects), [WCAG 2.2](https://www.w3.org/TR/WCAG22/) and [Core Web Vitals](https://web.dev/articles/vitals)
- [Google product information](https://developers.google.com/search/docs/appearance/structured-data/product-snippet)
