Server-only code: database access, authentication and business rules.
Start each module with `import "server-only";` so it cannot reach the browser.

- `database.ts` opens the shared connection. Call `connectDatabase()` before each operation.
- `admin/` holds everything only the administrator may do. Each exported operation starts with `await requireAdmin();`. `access.ts` decides, `route.ts` applies it to every address under `/api/admin`, `session.ts` opens and ends sessions, and `credentials.ts` checks the password and authenticator code.
- `admin/gems.ts` holds the inventory rules. Change gems through it, not through the model.
- `admin/gem-views.ts` reads gems for the administrator's screens, and `admin/categories.ts` manages categories.
- `admin/transfers.ts` exports stones, reviews an uploaded spreadsheet, applies it line by line and prepares its undoing. It changes gems only through `applyPlannedChange` in `admin/gems.ts`.
- `spreadsheet/` reads and writes the CSV and Excel files, and refuses unsafe ones. It knows nothing about the database.
- `admin/enquiries.ts` reads requests for the inbox, and `admin/inbox.ts` counts and records the seller's work on them. What the visitor sent is never changed, only removed by `admin/privacy.ts`.
- `admin/content.ts` keeps drafts, versions and publication of site content, and `admin/settings.ts` the shop choices.
- `admin/privacy.ts` removes personal details for good and records that it did. Nothing else may.
- `log.ts` logs a failure without quoting data. Use it wherever private data is saved.
- `content.ts` reads published content for visitors, and `public-content.ts` is the only way it may reach them. Private notes stop there.
- `measure.ts` adds visits to daily totals and decides what counts. It must never store anything about the visitor. `admin/business-report.ts` turns the totals and the enquiries into the reports page.
- `action-result.ts` turns refusals into messages for server actions and refreshes public pages.
- `gems.ts` answers visitors and must not import from `admin/`.
- `catalogue.ts` searches, filters, orders and counts the public list. It never finds or counts a stone by something its visitor may not see.
- `currency.ts` finds the currency of the visitor who is asking. Never call it in a cached function.
- `enquiries.ts` saves quotation requests and messages, each once, and `enquiry-request.ts` checks who is sending. Never log what a visitor wrote.
- `rate-limit.ts` counts attempts in the database, which every server instance shares.
- `public-gem.ts` is the only way gem data may reach a visitor. Never pass a model record to a component.
- `models/` stores null for an unknown value, prices in minor units, and carats and millimetres in thousandths.
- `operations.ts` holds what every write shares: input parsing, transactions and refusals that are safe to show.
- `media/` stores and checks files. `storage.ts` picks Vercel Blob, or the database when it is on this computer. `admin/media.ts` holds every decision about a file. Visitors get files only through `photos.ts` and `reports.ts`.
