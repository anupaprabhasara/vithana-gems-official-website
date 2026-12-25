Vithana Gems | Part 17 of 26 | Build safe Excel and CSV catalogue transfers

Read the local instructions, docs/vithana/BRIEF.md and docs/vithana/PROGRESS.md. Inspect the existing code and Git changes. Implement this part directly in the same full-stack Next.js project. Preserve prior features and unrelated edits. Resolve missing local prerequisites first. Keep secrets private and demo data isolated.

Build /admin/imports with protected UTF-8 CSV and Excel .xlsx template downloads, file upload, validation, change preview, confirmation, progress, row-level results and filtered catalogue export in both formats. Use a maintained parser compatible with the runtime and document supported file sizes. Reuse the gem editor’s validation and media approval rules. Never expose private contacts, private evidence or storage keys in public catalogue exports.

Define stable columns for ID, category, name, all gem measurements and attributes, USD and LKR decimal prices, stock, description and approved media references. Preserve identifiers with leading zeros. Document required columns, unit conventions and valid status values. Match on gem ID. Blank optional cells preserve existing values on edits. Provide an explicit clear operation only where permitted. Start new entries as drafts and never silently unpublish or overwrite live records.

Check duplicate IDs, missing categories, invalid currency precision, unsafe file structures, oversized workbooks, formulas, macros and unknown media IDs. Do not fetch arbitrary remote URLs or execute spreadsheet content. Protect exported text against spreadsheet formula injection. Show inserts, edits, conflicts and errors with line numbers. Keep the dry run read-only for inventory. Require explicit confirmation of the same reviewed file and revisions. Process bounded resumable batches with an operation ID. Give the owner a pre-change snapshot and a safe restore preview that protects subsequent edits.

Test a clean CSV and XLSX round trip, repeated commit, invalid rows, formula-like text, long IDs, an interrupted batch and a conflicting admin edit. Supply small synthetic samples and a concise owner guide. Test all unauthorised routes and private-file access.

Run relevant tests and the project checks. Fix regressions. Record changed paths, commands, actual results and pending external checks in docs/vithana/PROGRESS.md. Report the outcome and stop here. Do not push to Git, deploy the site or change production services.
