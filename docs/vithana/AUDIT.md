# Pre-release audit

Where the audit stands, for whoever continues it. The rules are in `BRIEF.md`; earlier results are in `PROGRESS.md`.

| Phase | State |
| --- | --- |
| 1. Baseline | **Done** on 2026-12-25 |
| 2. Code and business logic | Not started |
| 3. Backend, API and security | Not started |
| 4. UI, UX and mobile | Not started |
| 5. Performance and SEO | Not started |
| 6. Logo and images | Not started |
| 7. Sample data | Not started |
| 8. Fix and verify | Not started |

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

A passed run does not explain them, so look at both in Phase 4.

## Seen in the logs, to look at later

- The server wrote `Error: aborted` (`ECONNRESET`) 13 times during the browser tests. It means that a browser closed its connection early, most likely when a test left a page. No test failed.
- Messages about a missing `MONGODB_URI` are expected: one test server runs without a database on purpose.

## Findings

None yet. The files have not been reviewed.

## Coverage

328 tracked files: everything in `src`, `scripts`, `tests` and `.github`, and the files in the root. A tick means that the whole file was read, not that it was approved. 8 were read for the baseline. Pictures and fonts are looked at instead of read.

### Root (6 of 12)

- [x] `.env.example`
- [x] `.gitignore`
- [x] `AGENTS.md`
- [ ] `README.md`
- [ ] `eslint.config.mjs`
- [ ] `next.config.ts`
- [x] `package.json`
- [x] `playwright.config.ts`
- [ ] `pnpm-lock.yaml`
- [ ] `pnpm-workspace.yaml`
- [ ] `tsconfig.json`
- [x] `vitest.config.mts`

### .github/workflows (1 of 1)

- [x] `.github/workflows/checks.yml`

### scripts (0 of 8)

- [ ] `scripts/admin-setup.ts`
- [ ] `scripts/backup.ts`
- [ ] `scripts/check-config.ts`
- [ ] `scripts/config-rules.ts`
- [ ] `scripts/db.ts`
- [ ] `scripts/fixtures.ts`
- [ ] `scripts/local-database.ts`
- [ ] `scripts/stand-ins.ts`

### src (0 of 1)

- [ ] `src/proxy.ts`

### src/app (0 of 9)

- [ ] `src/app/apple-icon.png`
- [ ] `src/app/favicon.ico`
- [ ] `src/app/global-error.tsx`
- [ ] `src/app/globals.css`
- [ ] `src/app/icon.png`
- [ ] `src/app/layout.tsx`
- [ ] `src/app/not-found.tsx`
- [ ] `src/app/robots.ts`
- [ ] `src/app/sitemap.ts`

### src/app/(site) (0 of 16)

- [ ] `src/app/(site)/about/page.tsx`
- [ ] `src/app/(site)/authenticity/page.tsx`
- [ ] `src/app/(site)/buying-guide/page.tsx`
- [ ] `src/app/(site)/compare/page.tsx`
- [ ] `src/app/(site)/contact/page.tsx`
- [ ] `src/app/(site)/error.tsx`
- [ ] `src/app/(site)/faq/page.tsx`
- [ ] `src/app/(site)/gems/[slug]/page.tsx`
- [ ] `src/app/(site)/gems/page.tsx`
- [ ] `src/app/(site)/layout.tsx`
- [ ] `src/app/(site)/page.tsx`
- [ ] `src/app/(site)/privacy/page.tsx`
- [ ] `src/app/(site)/shipping-returns/page.tsx`
- [ ] `src/app/(site)/terms/page.tsx`
- [ ] `src/app/(site)/testimonials/page.tsx`
- [ ] `src/app/(site)/wishlist/page.tsx`

### src/app/admin (0 of 31)

- [ ] `src/app/admin/(signed-in)/categories/actions.ts`
- [ ] `src/app/admin/(signed-in)/categories/page.tsx`
- [ ] `src/app/admin/(signed-in)/content/[key]/page.tsx`
- [ ] `src/app/admin/(signed-in)/content/[key]/preview/page.tsx`
- [ ] `src/app/admin/(signed-in)/content/actions.ts`
- [ ] `src/app/admin/(signed-in)/content/page.tsx`
- [ ] `src/app/admin/(signed-in)/enquiries/[reference]/page.tsx`
- [ ] `src/app/admin/(signed-in)/enquiries/actions.ts`
- [ ] `src/app/admin/(signed-in)/enquiries/page.tsx`
- [ ] `src/app/admin/(signed-in)/gems/[id]/page.tsx`
- [ ] `src/app/admin/(signed-in)/gems/[id]/photos/page.tsx`
- [ ] `src/app/admin/(signed-in)/gems/[id]/preview/page.tsx`
- [ ] `src/app/admin/(signed-in)/gems/actions.ts`
- [ ] `src/app/admin/(signed-in)/gems/new/page.tsx`
- [ ] `src/app/admin/(signed-in)/gems/page.tsx`
- [ ] `src/app/admin/(signed-in)/imports/[id]/page.tsx`
- [ ] `src/app/admin/(signed-in)/imports/actions.ts`
- [ ] `src/app/admin/(signed-in)/imports/page.tsx`
- [ ] `src/app/admin/(signed-in)/layout.tsx`
- [ ] `src/app/admin/(signed-in)/media/actions.ts`
- [ ] `src/app/admin/(signed-in)/media/page.tsx`
- [ ] `src/app/admin/(signed-in)/page.tsx`
- [ ] `src/app/admin/(signed-in)/privacy/actions.ts`
- [ ] `src/app/admin/(signed-in)/privacy/page.tsx`
- [ ] `src/app/admin/(signed-in)/reports/page.tsx`
- [ ] `src/app/admin/(signed-in)/settings/actions.ts`
- [ ] `src/app/admin/(signed-in)/settings/page.tsx`
- [ ] `src/app/admin/error.tsx`
- [ ] `src/app/admin/layout.tsx`
- [ ] `src/app/admin/sign-in/actions.ts`
- [ ] `src/app/admin/sign-in/page.tsx`

### src/app/api (0 of 12)

- [ ] `src/app/api/admin/enquiries/new/route.ts`
- [ ] `src/app/api/admin/gems/export/route.ts`
- [ ] `src/app/api/admin/imports/[id]/file/route.ts`
- [ ] `src/app/api/admin/imports/route.ts`
- [ ] `src/app/api/admin/imports/template/route.ts`
- [ ] `src/app/api/admin/media/[id]/file/route.ts`
- [ ] `src/app/api/admin/media/[id]/upload/route.ts`
- [ ] `src/app/api/contact/route.ts`
- [ ] `src/app/api/counts/route.ts`
- [ ] `src/app/api/gems/[slug]/report/route.ts`
- [ ] `src/app/api/gems/route.ts`
- [ ] `src/app/api/quotations/route.ts`

### src/app/dev (0 of 3)

- [ ] `src/app/dev/components/demo-gem.ts`
- [ ] `src/app/dev/components/page.dev.tsx`
- [ ] `src/app/dev/components/preview.tsx`

### src/app/photos (0 of 1)

- [ ] `src/app/photos/[file]/route.ts`

### src/components (0 of 3)

- [ ] `src/components/currency.tsx`
- [ ] `src/components/measure.tsx`
- [ ] `src/components/message-page.tsx`

### src/components/admin (0 of 28)

- [ ] `src/components/admin/admin-shell.tsx`
- [ ] `src/components/admin/category-manager.tsx`
- [ ] `src/components/admin/content/content-editor.tsx`
- [ ] `src/components/admin/content/fields.tsx`
- [ ] `src/components/admin/content/item-list.tsx`
- [ ] `src/components/admin/enquiries/enquiry-controls.tsx`
- [ ] `src/components/admin/enquiries/new-enquiries.tsx`
- [ ] `src/components/admin/gems/conflict-notice.tsx`
- [ ] `src/components/admin/gems/gem-editor.tsx`
- [ ] `src/components/admin/gems/listing-controls.tsx`
- [ ] `src/components/admin/media/asset-list.tsx`
- [ ] `src/components/admin/media/asset-review.tsx`
- [ ] `src/components/admin/media/gallery-editor.tsx`
- [ ] `src/components/admin/media/gem-media.tsx`
- [ ] `src/components/admin/media/labels.ts`
- [ ] `src/components/admin/media/send-file.ts`
- [ ] `src/components/admin/media/uploader.tsx`
- [ ] `src/components/admin/media/use-task.ts`
- [ ] `src/components/admin/privacy-controls.tsx`
- [ ] `src/components/admin/report-parts.tsx`
- [ ] `src/components/admin/settings-form.tsx`
- [ ] `src/components/admin/sign-in-form.tsx`
- [ ] `src/components/admin/sign-out-button.tsx`
- [ ] `src/components/admin/transfers/transfer-controls.tsx`
- [ ] `src/components/admin/transfers/transfer-rows.tsx`
- [ ] `src/components/admin/transfers/upload-form.tsx`
- [ ] `src/components/admin/use-unsaved-warning.ts`
- [ ] `src/components/admin/when-ready.tsx`

### src/components/catalogue (0 of 2)

- [ ] `src/components/catalogue/filter-panel.tsx`
- [ ] `src/components/catalogue/sort-menu.tsx`

### src/components/content (0 of 2)

- [ ] `src/components/content/owner-page.tsx`
- [ ] `src/components/content/page-content.tsx`

### src/components/enquiry (0 of 4)

- [ ] `src/components/enquiry/contact-form.tsx`
- [ ] `src/components/enquiry/form-parts.tsx`
- [ ] `src/components/enquiry/quotation-form.tsx`
- [ ] `src/components/enquiry/use-enquiry.ts`

### src/components/gem (0 of 9)

- [ ] `src/components/gem/gallery-frame.tsx`
- [ ] `src/components/gem/gem-card.tsx`
- [ ] `src/components/gem/gem-detail.tsx`
- [ ] `src/components/gem/gem-facts.tsx`
- [ ] `src/components/gem/gem-gallery.tsx`
- [ ] `src/components/gem/photo-viewer.tsx`
- [ ] `src/components/gem/price.tsx`
- [ ] `src/components/gem/status-label.tsx`
- [ ] `src/components/gem/use-swipe.ts`

### src/components/home (0 of 2)

- [ ] `src/components/home/opening.tsx`
- [ ] `src/components/home/sections.tsx`

### src/components/saved (0 of 6)

- [ ] `src/components/saved/comparison.tsx`
- [ ] `src/components/saved/list-parts.tsx`
- [ ] `src/components/saved/save-controls.tsx`
- [ ] `src/components/saved/saved-count.tsx`
- [ ] `src/components/saved/saved-gems.ts`
- [ ] `src/components/saved/wishlist.tsx`

### src/components/site (0 of 10)

- [ ] `src/components/site/breadcrumbs.tsx`
- [ ] `src/components/site/contact-details.tsx`
- [ ] `src/components/site/json-ld.tsx`
- [ ] `src/components/site/mobile-menu.tsx`
- [ ] `src/components/site/nav-link.tsx`
- [ ] `src/components/site/search-form.tsx`
- [ ] `src/components/site/site-footer.tsx`
- [ ] `src/components/site/site-header.tsx`
- [ ] `src/components/site/site-shell.tsx`
- [ ] `src/components/site/wordmark.tsx`

### src/components/ui (0 of 8)

- [ ] `src/components/ui/button.ts`
- [ ] `src/components/ui/drawer.tsx`
- [ ] `src/components/ui/feedback.tsx`
- [ ] `src/components/ui/filters.tsx`
- [ ] `src/components/ui/form.tsx`
- [ ] `src/components/ui/icon.tsx`
- [ ] `src/components/ui/keep-focus-inside.ts`
- [ ] `src/components/ui/link-pending.tsx`

### src/fonts (0 of 5)

- [ ] `src/fonts/cormorant-garamond.LICENSE.txt`
- [ ] `src/fonts/cormorant-garamond.woff2`
- [ ] `src/fonts/index.ts`
- [ ] `src/fonts/source-sans-3.LICENSE.txt`
- [ ] `src/fonts/source-sans-3.woff2`

### src/lib (0 of 24)

- [ ] `src/lib/admin.ts`
- [ ] `src/lib/catalogue.ts`
- [ ] `src/lib/content.ts`
- [ ] `src/lib/countries.ts`
- [ ] `src/lib/currency.ts`
- [ ] `src/lib/decimal.ts`
- [ ] `src/lib/enquiry.ts`
- [ ] `src/lib/gem-form.ts`
- [ ] `src/lib/gem-input.ts`
- [ ] `src/lib/gem-list.ts`
- [ ] `src/lib/gem.ts`
- [ ] `src/lib/inbox.ts`
- [ ] `src/lib/measure.ts`
- [ ] `src/lib/media.ts`
- [ ] `src/lib/money.ts`
- [ ] `src/lib/privacy.ts`
- [ ] `src/lib/report.ts`
- [ ] `src/lib/saved.ts`
- [ ] `src/lib/seo.ts`
- [ ] `src/lib/settings.ts`
- [ ] `src/lib/site.ts`
- [ ] `src/lib/starting-pages.ts`
- [ ] `src/lib/time.ts`
- [ ] `src/lib/transfer.ts`

### src/server (0 of 21)

- [ ] `src/server/README.md`
- [ ] `src/server/action-result.ts`
- [ ] `src/server/catalogue-cache.ts`
- [ ] `src/server/catalogue.ts`
- [ ] `src/server/content.ts`
- [ ] `src/server/currency.ts`
- [ ] `src/server/database.ts`
- [ ] `src/server/enquiries.ts`
- [ ] `src/server/enquiry-request.ts`
- [ ] `src/server/env.ts`
- [ ] `src/server/gems.ts`
- [ ] `src/server/indexes.ts`
- [ ] `src/server/log.ts`
- [ ] `src/server/measure.ts`
- [ ] `src/server/operations.ts`
- [ ] `src/server/photos.ts`
- [ ] `src/server/public-content.ts`
- [ ] `src/server/public-gem.ts`
- [ ] `src/server/rate-limit.ts`
- [ ] `src/server/reports.ts`
- [ ] `src/server/settings.ts`

### src/server/admin (0 of 15)

- [ ] `src/server/admin/access.ts`
- [ ] `src/server/admin/business-report.ts`
- [ ] `src/server/admin/categories.ts`
- [ ] `src/server/admin/content.ts`
- [ ] `src/server/admin/credentials.ts`
- [ ] `src/server/admin/enquiries.ts`
- [ ] `src/server/admin/gem-views.ts`
- [ ] `src/server/admin/gems.ts`
- [ ] `src/server/admin/inbox.ts`
- [ ] `src/server/admin/media.ts`
- [ ] `src/server/admin/privacy.ts`
- [ ] `src/server/admin/session.ts`
- [ ] `src/server/admin/settings.ts`
- [ ] `src/server/admin/stock.ts`
- [ ] `src/server/admin/transfers.ts`

### src/server/media (0 of 5)

- [ ] `src/server/media/blob-files.ts`
- [ ] `src/server/media/complete.ts`
- [ ] `src/server/media/database-files.ts`
- [ ] `src/server/media/inspect.ts`
- [ ] `src/server/media/storage.ts`

### src/server/models (0 of 15)

- [ ] `src/server/models/admin-session.ts`
- [ ] `src/server/models/asset.ts`
- [ ] `src/server/models/category.ts`
- [ ] `src/server/models/content.ts`
- [ ] `src/server/models/daily-count.ts`
- [ ] `src/server/models/enquiry.ts`
- [ ] `src/server/models/fields.ts`
- [ ] `src/server/models/file-chunk.ts`
- [ ] `src/server/models/gem.ts`
- [ ] `src/server/models/inventory-event.ts`
- [ ] `src/server/models/privacy-event.ts`
- [ ] `src/server/models/rate-count.ts`
- [ ] `src/server/models/redirect.ts`
- [ ] `src/server/models/store-settings.ts`
- [ ] `src/server/models/transfer.ts`

### src/server/spreadsheet (0 of 4)

- [ ] `src/server/spreadsheet/csv.ts`
- [ ] `src/server/spreadsheet/file.ts`
- [ ] `src/server/spreadsheet/send.ts`
- [ ] `src/server/spreadsheet/workbook.ts`

### tests/e2e (0 of 23)

- [ ] `tests/e2e/admin.spec.ts`
- [ ] `tests/e2e/catalogue.spec.ts`
- [ ] `tests/e2e/content.spec.ts`
- [ ] `tests/e2e/demo.spec.ts`
- [ ] `tests/e2e/enquiries.spec.ts`
- [ ] `tests/e2e/gem-detail.spec.ts`
- [ ] `tests/e2e/home.spec.ts`
- [ ] `tests/e2e/imports.spec.ts`
- [ ] `tests/e2e/inventory.spec.ts`
- [ ] `tests/e2e/layout.spec.ts`
- [ ] `tests/e2e/media.spec.ts`
- [ ] `tests/e2e/pages.spec.ts`
- [ ] `tests/e2e/preview.spec.ts`
- [ ] `tests/e2e/privacy.spec.ts`
- [ ] `tests/e2e/reports.spec.ts`
- [ ] `tests/e2e/saved.spec.ts`
- [ ] `tests/e2e/search.spec.ts`
- [ ] `tests/e2e/security.spec.ts`
- [ ] `tests/e2e/seo.spec.ts`
- [ ] `tests/e2e/sign-in.ts`
- [ ] `tests/e2e/smoke.spec.ts`
- [ ] `tests/e2e/storefront.ts`
- [ ] `tests/e2e/test.ts`

### tests/integration (0 of 18)

- [ ] `tests/integration/admin-access.test.ts`
- [ ] `tests/integration/backup.test.ts`
- [ ] `tests/integration/blob-files.test.ts`
- [ ] `tests/integration/catalogue.test.ts`
- [ ] `tests/integration/config.test.ts`
- [ ] `tests/integration/content.test.ts`
- [ ] `tests/integration/database.test.ts`
- [ ] `tests/integration/enquiries.test.ts`
- [ ] `tests/integration/inbox.test.ts`
- [ ] `tests/integration/inventory-tools.test.ts`
- [ ] `tests/integration/inventory.test.ts`
- [ ] `tests/integration/isolation.test.ts`
- [ ] `tests/integration/media.test.ts`
- [ ] `tests/integration/privacy.test.ts`
- [ ] `tests/integration/reports.test.ts`
- [ ] `tests/integration/saved.test.ts`
- [ ] `tests/integration/search.test.ts`
- [ ] `tests/integration/transfers.test.ts`

### tests/load (0 of 1)

- [ ] `tests/load/catalogue.ts`

### tests/setup (0 of 8)

- [ ] `tests/setup/admin-server.ts`
- [ ] `tests/setup/admin.ts`
- [ ] `tests/setup/catalogue.ts`
- [ ] `tests/setup/database.ts`
- [ ] `tests/setup/enquiry.ts`
- [ ] `tests/setup/mongo.ts`
- [ ] `tests/setup/no-production.ts`
- [ ] `tests/setup/service-env.ts`

### tests/unit (1 of 21)

- [ ] `tests/unit/__snapshots__/spreadsheet.test.ts.snap`
- [ ] `tests/unit/admin-guard.test.ts`
- [ ] `tests/unit/catalogue.test.ts`
- [ ] `tests/unit/config-rules.test.ts`
- [ ] `tests/unit/content.test.ts`
- [ ] `tests/unit/credentials.test.ts`
- [ ] `tests/unit/currency.test.ts`
- [ ] `tests/unit/enquiry.test.ts`
- [ ] `tests/unit/gem-form.test.ts`
- [ ] `tests/unit/gem-rules.test.ts`
- [x] `tests/unit/handover.test.ts`
- [ ] `tests/unit/inbox.test.ts`
- [ ] `tests/unit/log.test.ts`
- [ ] `tests/unit/media-files.test.ts`
- [ ] `tests/unit/money.test.ts`
- [ ] `tests/unit/report.test.ts`
- [ ] `tests/unit/saved.test.ts`
- [ ] `tests/unit/seo.test.ts`
- [ ] `tests/unit/settings.test.ts`
- [ ] `tests/unit/site.test.ts`
- [ ] `tests/unit/spreadsheet.test.ts`
