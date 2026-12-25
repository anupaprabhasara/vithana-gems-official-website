Vithana Gems | Part 21 of 26 | Review security, privacy and recovery

Read the local instructions, docs/vithana/BRIEF.md and docs/vithana/PROGRESS.md. Inspect the existing code and Git changes. Implement this part directly in the same full-stack Next.js project. Preserve prior features and unrelated edits. Resolve missing local prerequisites first. Keep secrets private and demo data isolated.

Perform a defensive review of this repository and its isolated test deployment. Fix identified issues and add regression tests. Keep testing confined to owned code and authorised development fixtures. Do not probe third-party services or live customer data.

List each private page, mutation, file read, direct-upload grant, callback, export, job and form. Verify the correct identity, authorisation and validation at the data boundary. Check that anonymous requests cannot read drafts, private certificates, administrative records, contact information, private notes or export files. Check fail-closed provider setup, session expiry, origin protections, shared rate limiting, safe content rendering, public data projections, file limits and signed callback verification. Use the installed provider libraries for identity and message verification.

Review production headers and caching with Next.js, Blob, the identity service and image delivery. Avoid broad permissions introduced only to silence warnings. Verify user input cannot set server-owned fields or enter logs, error reports or analytics. Review dependencies and secret handling without printing values. Check the search and quotation handlers for prohibited query operators, oversized requests and accidental contact-data disclosure. Ensure .env files, test screenshots, preview data and credentials are excluded from commits and public files.

Prepare owner-configurable enquiry retention, authorised redaction or removal and audit records. Keep destructive retention jobs disabled until a policy is approved. Test dry runs on synthetic data. Document database backup, private media recovery, credential rotation, administrator recovery, rollback and outage response. Demonstrate an isolated restore or mark its external prerequisite explicitly.

Report findings by impact with the actual fixes and test evidence. Do not claim a certification, legal compliance or a complete security guarantee. Record unresolved release risks and continue all independent work.

Run relevant tests and the project checks. Fix regressions. Record changed paths, commands, actual results and pending external checks in docs/vithana/PROGRESS.md. Report the outcome and stop here. Do not push to Git, deploy the site or change production services.
