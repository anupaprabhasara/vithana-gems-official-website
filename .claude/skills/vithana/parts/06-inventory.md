Vithana Gems | Part 06 of 26 | Build the seller’s inventory tools

Read the local instructions, docs/vithana/BRIEF.md and docs/vithana/PROGRESS.md. Inspect the existing code and Git changes. Implement this part directly in the same full-stack Next.js project. Preserve prior features and unrelated edits. Resolve missing local prerequisites first. Keep secrets private and demo data isolated.

Build /admin/gems and /admin/categories with real database-backed list, search, status filters, pagination, add, edit, duplicate-as-new-draft, preview, publish, unpublish and archive. Use the model, price parser, media controls and access guard already in the repository. Let the administrator rename and order categories and prevent deleting one that is still in use.

Group the gem editor into identity, measurements, characteristics, origin and treatment, photographs, optional laboratory report, two prices and availability. Show units and errors beside their fields, keep draft input across validation failures and warn before discarding unsaved work. Present both currency fields side by side when space permits. Require a unique ID, suitable name, active category, approved cover and both positive prices for publication. Validate these conditions on every server write, including future spreadsheet imports. Keep unknown facts unspecified.

Protect edits with a revision match. On conflicting saves show what changed. Support Available to Reserved or Sold, Reserved to Available or Sold, and an explicit confirmed correction for a mistaken Sold state. Preserve old references, enquiry history and redirects after slug changes. Log protected stock and pricing changes. Refresh affected public views after successful publication or stock changes.

Build a reproducible development catalogue of at least 30 synthetic stones, with reviewed test media, several categories, one hidden draft, one reserved, one sold, tied prices and missing certificates. Use supplied or licensed test photographs with provenance, or neutral labelled stand-ins for local previews. Include test gem VG-001 at USD 850.00 and LKR 265000.00. Do not imply that these are the seller’s real stones.

Test one full admin create/edit/publish/reserve/release/sell cycle, rejected publication, stale update and archived visibility. Confirm public stock rules with service-level tests.

Run relevant tests and the project checks. Fix regressions. Record changed paths, commands, actual results and pending external checks in docs/vithana/PROGRESS.md. Report the outcome and stop here. Do not push to Git, deploy the site or change production services.
