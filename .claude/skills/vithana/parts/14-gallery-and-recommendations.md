Vithana Gems | Part 14 of 26 | Polish gem detail, zoom and recommendations

Read the local instructions, docs/vithana/BRIEF.md and docs/vithana/PROGRESS.md. Inspect the existing code and Git changes. Implement this part directly in the same full-stack Next.js project. Preserve prior features and unrelated edits. Resolve missing local prerequisites first. Keep secrets private and demo data isolated.

Upgrade the gem detail experience without replacing the working quote logic. On desktop, pair the gallery with a concise information panel containing the name, reference, weight, availability, selected price and primary action. On mobile put the gallery first and keep the action easy to reach without covering content or device safe areas. Include structured specifications with units, description, origin and treatment when supported. Show missing facts honestly. Never infer “unheated”, “natural” or a country from a photograph.

Implement ordered thumbnails, swipe, keyboard navigation, accessible zoom in and out, pan when zoomed, close control, Escape, focus return and predictable page scroll restoration. Use optimised thumbnails and load high-resolution media on demand. Preserve the full stone shape and real colour. Handle single images, long galleries, image errors, reduced motion and slow connections. Show a clear certificate action only for a currently approved report. Handle unavailable report access gracefully.

Suggest up to four other available published stones, prioritising matching type, colour, carat weight and selected-currency price proximity. Exclude the current stone and duplicates, use deterministic fallbacks and omit an empty section. For reserved or sold gems display the correct label and similar stones instead of a request form. When a sold price is hidden, ignore that price in ranking and exclude it from all public page data.

Test gallery interactions on touch, mouse and keyboard, document access after withdrawal, status changes while open and the return to filtered results. Re-run the original quotation demo and visually inspect phone and desktop screenshots.

Run relevant tests and the project checks. Fix regressions. Record changed paths, commands, actual results and pending external checks in docs/vithana/PROGRESS.md. Report the outcome and stop here. Do not push to Git, deploy the site or change production services.
