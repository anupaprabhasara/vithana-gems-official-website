Vithana Gems | Part 13 of 26 | Finish search, filtering and sorting

Read the local instructions, docs/vithana/BRIEF.md and docs/vithana/PROGRESS.md. Inspect the existing code and Git changes. Implement this part directly in the same full-stack Next.js project. Preserve prior features and unrelated edits. Resolve missing local prerequisites first. Keep secrets private and demo data isolated.

Finish the catalogue experience at /gems. Connect header search, homepage categories and browser history. Match a full gem ID exactly and support normalised name and category search with a defined relevance order. Provide combinable filters for price in the selected currency, carat range, type, colour, shape, cut, clarity, origin, treatment, natural or synthetic classification, transparency, certificate availability and stock. Show useful counts, applied filters, individual removal, clear all and a recovery suggestion for zero results.

Use a discoverable desktop filter panel and a mobile drawer with labelled controls, Apply and Reset, focus containment and scroll restoration. Keep results and entered state in sync across refresh, shared URLs and Back. Offer newest first and ascending or descending price or weight. Use validated, bounded URL parameters and indexed database queries with a validated cursor containing the last sort key and a stable ID tie-breaker. Never pass raw query objects to Mongoose. Reset pagination on filter or currency changes. Avoid downloading the full collection or querying each card separately.

Keep sold stones available to browse. When their prices are hidden, prevent amount disclosure through result payloads, price ranges, sort order or filter counts. Define clear behaviour for unpriced items, including exclusion from price-range results. Keep non-price filters when currency changes. Make pagination links usable without relying solely on infinite scroll.

Add integration tests for duplicate sort keys, invalid bounds, empty values, special characters, hidden drafts and hidden prices. Verify a desktop search and a complete mobile filter, detail, back and currency-switch journey. Inspect query plans on representative synthetic records before adding more indexes.

Run relevant tests and the project checks. Fix regressions. Record changed paths, commands, actual results and pending external checks in docs/vithana/PROGRESS.md. Report the outcome and stop here. Do not push to Git, deploy the site or change production services.
