Vithana Gems | Part 22 of 26 | Automate end-to-end tests and continuous integration

Read the local instructions, docs/vithana/BRIEF.md and docs/vithana/PROGRESS.md. Inspect the existing code and Git changes. Implement this part directly in the same full-stack Next.js project. Preserve prior features and unrelated edits. Resolve missing local prerequisites first. Keep secrets private and demo data isolated.

Consolidate the real unit, integration and Playwright suites. Run from a clean install using the lockfile and an isolated replica-set database. Add CI appropriate to the repository, using GitHub Actions when hosted on GitHub. Run lint, strict type checks, unit and integration tests, production build and browser tests. Use independent jobs or isolated fixtures so runs can repeat safely. Keep all integrations in test mode and redact failure artifacts.

Exercise Chromium, Firefox and WebKit with representative phone and desktop viewports. Cover each of the following in a traceable release checklist.

1. Guest navigation, exact ID search, combined filters, back navigation, price sorting, tied results and empty results.
2. Both currencies across every view and form, stale amounts and two independent sessions.
3. Wishlist persistence, compare limit, missing records and unavailable browser storage.
4. Gallery controls, certificate authorisation, published versus draft data and hidden sold prices.
5. The Part 10 quote scenario, simultaneous retries, price revision during entry, concurrent sale, optional offer, contact-only request, delayed mail and one-recipient failure.
6. Admin sign-in boundaries, editing, notes, stock transitions, redirect, CMS revision restore and verified testimonials.
7. CSV and Excel import preview, safe export, reporting accuracy, metadata, keyboard navigation and mobile layout.
8. Test search and pagination on 1,000 and 10,000 generated records in an isolated database. Measure latency, query scans and total database connections at a documented load. Fix actual bottlenecks and repeat the measurements.

Fix failures at their cause. Keep regressions, avoid hiding them with long sleeps or blanket retries, and report real pass, fail, skip and blocked counts. Save exact rerun commands and a short verification report in docs/vithana/QA.md.

Run relevant tests and the project checks. Fix regressions. Record changed paths, commands, actual results and pending external checks in docs/vithana/PROGRESS.md. Report the outcome and stop here. Do not push to Git, deploy the site or change production services.
