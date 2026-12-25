Vithana Gems | Part 20 of 26 | Refine responsive design, motion and accessibility

Read the local instructions, docs/vithana/BRIEF.md and docs/vithana/PROGRESS.md. Inspect the existing code and Git changes. Implement this part directly in the same full-stack Next.js project. Preserve prior features and unrelated edits. Resolve missing local prerequisites first. Keep secrets private and demo data isolated.

Run a dedicated design and usability pass on the implemented Vithana Gems project. Preserve the working requirements and visual identity. Start the app with the synthetic catalogue. Use Playwright to capture every main storefront and admin page at 320, 375, 390, 768, 1024, 1440 and 1920 pixels, including a short landscape view. Inspect the actual screenshots. Fix defects, capture the corrected views and add regression assertions.

Check header spacing, long names and prices, full-stone image crops, sticky controls, touch targets, safe areas, drawer stacking, menu dismissal, focus restoration, comparison scroll, form errors, loading indicators and empty states. Opening a modal must prevent background interaction and scroll, and closing it must restore the original position. Confirm forms remain reachable with a virtual keyboard. Ensure admin data tables can be used on a phone.

Use subtle feedback on hover, focus, save, removal and navigation. Keep layouts steady when changing currencies, filtering, opening a gallery or waiting on a network request. Avoid scroll hijacking, dramatic entrance effects and animation-dependent controls. Respect reduced motion. Check WCAG 2.2 AA with automated tests and manual keyboard inspection, including contrast, labels, visible focus, skip links, notification announcements and zoom to 200%.

Measure before and after on home, catalogue and gem detail. Optimise image sizing, fonts, server queries and unnecessary client JavaScript. Target field LCP at most 2.5 s, INP at most 200 ms and CLS at most 0.1 at the 75th percentile. Report lab evidence separately. Do not claim real-device testing or field results without them.

Run relevant tests and the project checks. Fix regressions. Record changed paths, commands, actual results and pending external checks in docs/vithana/PROGRESS.md. Report the outcome and stop here. Do not push to Git, deploy the site or change production services.
