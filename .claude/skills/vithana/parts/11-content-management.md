Vithana Gems | Part 11 of 26 | Give the seller control over site content

Read the local instructions, docs/vithana/BRIEF.md and docs/vithana/PROGRESS.md. Inspect the existing code and Git changes. Implement this part directly in the same full-stack Next.js project. Preserve prior features and unrelated edits. Resolve missing local prerequisites first. Keep secrets private and demo data isolated.

Build /admin/content and /admin/settings. Let the single administrator edit brand and contact details, verified social links, navigation, footer, banners, featured items, FAQ order, manually verified testimonials, and every informational page. Support page-specific search titles, descriptions and sharing images for Part 19. Use structured, validated content blocks, approved media selection and safe links. Reject executable markup, arbitrary scripts and unsafe URL schemes.

Provide draft, authenticated preview, publish, withdraw, reorder and restore previous revisions. Separate published and working content so saving a draft cannot change a live page. Check revisions on publish. Track author, date and changes. Refresh the affected routes and navigation. Make previews private and keep them out of search. Store testimonial verification and permission notes privately. Provide no public submission or review form. Require permission before publishing buyer identities or quotations.

Move the four provisional defaults into an editable settings form backed by the existing settings model. Connect each choice to real runtime behaviour. If the seller changes the starting currency, leave explicit visitor choices intact. Changing the visibility of sold prices must update every public surface. Changing the initial product range must preserve existing listings and support approved categories. Track client confirmation independently of the entered defaults.

Test a full draft-to-publication cycle, a rollback, a conflicting edit, a hidden testimonial, malicious markup rejection and all four settings. Document how the owner can make common changes without editing source files. Keep policy and business copy in draft until approved.

Run relevant tests and the project checks. Fix regressions. Record changed paths, commands, actual results and pending external checks in docs/vithana/PROGRESS.md. Report the outcome and stop here. Do not push to Git, deploy the site or change production services.
