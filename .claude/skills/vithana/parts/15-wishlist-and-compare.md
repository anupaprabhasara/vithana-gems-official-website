Vithana Gems | Part 15 of 26 | Add guest wishlists and comparison

Read the local instructions, docs/vithana/BRIEF.md and docs/vithana/PROGRESS.md. Inspect the existing code and Git changes. Implement this part directly in the same full-stack Next.js project. Preserve prior features and unrelated edits. Resolve missing local prerequisites first. Keep secrets private and demo data isolated.

Implement /wishlist and /compare and integrate their controls into cards, detail pages and the shared header. Keep stable gem IDs only in versioned, validated local storage for the current browser. Support a memory fallback when storage is blocked, safe hydration, cross-tab updates and recovery from corrupt values. Explain that these lists remain in this browser. Never store buyer contact details or a stale price snapshot in these lists.

Let customers save, remove, undo a removal and clear their wishlist with confirmation. Make compare selection distinct from favourites. Support two to four different gems with a clear limit message. Include a comparison entry point when one item has been chosen and an empty state directing visitors to the catalogue. Provide individual removal and clear all. Use a bounded, batched query for current public details.

Compare photos, reference, price, stock, weight, dimensions, type, colour, cut, shape, clarity, transparency, origin, treatment, classification and reports. Align units and missing attributes. Offer View gemstone and quotation actions only where appropriate. Keep row labels visible on a phone. Contain horizontal scrolling inside comparison. Never render draft data or a hidden sold price. Handle withdrawn references with a neutral message and easy removal.

Test anonymous browsing, reload, two tabs, denied storage, duplicate and fifth items, archived or sold records, keyboard control, currency switching and a small-screen comparison. Verify counts and accessible labels update immediately, and that a guest can request a quote from the chosen stone without a login.

Run relevant tests and the project checks. Fix regressions. Record changed paths, commands, actual results and pending external checks in docs/vithana/PROGRESS.md. Report the outcome and stop here. Do not push to Git, deploy the site or change production services.
