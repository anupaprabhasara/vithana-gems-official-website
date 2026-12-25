Vithana Gems | Part 07 of 26 | Connect the public catalogue and currencies

Read the local instructions, docs/vithana/BRIEF.md and docs/vithana/PROGRESS.md. Inspect the existing code and Git changes. Implement this part directly in the same full-stack Next.js project. Preserve prior features and unrelated edits. Resolve missing local prerequisites first. Keep secrets private and demo data isolated.

Build /gems and /gems/[slug] from published records. Use server-rendered queries through the shared catalogue service. Provide a responsive grid, clear stock labels, public reference numbers, carat weight, primary image, selected currency and a stable product link. Return 24 results per page by default with deterministic pagination. Display loading, empty and retry states and a genuine missing-page response for unpublished items. Follow valid slug redirects without loops. Link the catalogue from the home page.

Build the first complete gem detail view using the real gallery, optional report access, attribute groups, description, selected price and availability. Include only public values. For reserved stones show the price and a hold notice. Sold stones stay visible and follow the sold-price setting. Never reveal the negotiated price. Show links to other available stones when the item cannot be quoted. Connect the quotation action in Part 08, keeping unfinished interactions hidden until then.

Implement server and client currency synchronisation. Resolve an explicit valid URL choice, then a saved visitor choice, then the store default. Preserve a selection across navigation and reload without a wrong-currency flash or leaking one visitor’s selection into another response. Change every amount and price sort together. Clear typed offers and numeric price limits with a notice when currency changes. Preserve all other filters. Never convert prices automatically.

Test VG-001, both currencies, independent updates, hidden and visible sold prices, reserved and draft listings, two browser sessions, refresh and a cold deep link. Inspect the card and detail layouts on mobile and desktop.

Run relevant tests and the project checks. Fix regressions. Record changed paths, commands, actual results and pending external checks in docs/vithana/PROGRESS.md. Report the outcome and stop here. Do not push to Git, deploy the site or change production services.
