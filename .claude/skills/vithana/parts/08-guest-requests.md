Vithana Gems | Part 08 of 26 | Build quotation and contact forms

Read the local instructions, docs/vithana/BRIEF.md and docs/vithana/PROGRESS.md. Inspect the existing code and Git changes. Implement this part directly in the same full-stack Next.js project. Preserve prior features and unrelated edits. Resolve missing local prerequisites first. Keep secrets private and demo data isolated.

Implement the guest quotation experience on the detail page for published Available gems and the separate /contact page. Use accessible forms and Next.js POST handlers at /api/quotations and /api/contact. Keep the main action unmistakable. Show the selected gem photo, reference, name, price and currency. Collect full name, email, country, international phone or WhatsApp number, preferred contact method, optional positive proposed price in the displayed currency and optional message. Follow the store phone setting and require a usable number when phone or WhatsApp is selected. Explain use of contact data and that an enquiry does not hold the stone. The general contact form needs name, email, subject and message only.

Validate on both client and server with bounded inputs, server-side rate limits using shared storage, a spam trap and origin checks. Re-read current availability, reference, publication, revision and price on the server. Use a transaction with a conditional guard or equivalent atomic design to prevent an obsolete quote during a simultaneous sale or price edit. Return a conflict for a changed price or state. Ask for reconfirmation and preserve unsent input, clearing incompatible offers. Never accept the client’s price as authoritative.

Generate a public reference. Enforce a unique submission key with a matching payload fingerprint, return the existing result on an identical retry and reject conflicting reuse. Save the immutable gem snapshot, contact information, offer, timestamp, New status and two pending mail tasks together. Avoid logging personal details. Show success only after persistence. Return a reference without exposing another buyer’s data. Do not change stock.

Test no-offer, optional phone, international input, currency changes, retry, simultaneous clicks, unavailable stone, stale price, contact-only submission and database failure. Include a repeat after the gem has since sold.

Run relevant tests and the project checks. Fix regressions. Record changed paths, commands, actual results and pending external checks in docs/vithana/PROGRESS.md. Report the outcome and stop here. Do not push to Git, deploy the site or change production services.
