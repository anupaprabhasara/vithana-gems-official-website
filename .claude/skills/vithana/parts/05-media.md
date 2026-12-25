Vithana Gems | Part 05 of 26 | Implement photography and certificate management

Read the local instructions, docs/vithana/BRIEF.md and docs/vithana/PROGRESS.md. Inspect the existing code and Git changes. Implement this part directly in the same full-stack Next.js project. Preserve prior features and unrelated edits. Resolve missing local prerequisites first. Keep secrets private and demo data isolated.

Implement the administrator’s media library with files kept in one private Vercel Blob store. Originals, unapproved uploads and source certificates are private. Serve approved photographs from one public route that checks approval on every request, using a new name for each approval, and let next/image resize them. For reports, expose the reviewed copy through a controlled read route that verifies current publication and approval before serving the approved redacted version. Never return internal file names, original files, private metadata or arbitrary paths to visitors.

Support multiple high-resolution photos, cover selection, drag and keyboard reorder, alt text, progress, cancel, retry and attachment to a draft. Accept JPEG, PNG and WebP photographs plus PDF or image certificates. Enforce size, count, dimensions, actual file signature and file-type constraints. Set documented limits. After checking the administrator, issue an upload permission for one name, type and size, bound to a pending record. The browser then asks the server to check the file. Quarantine until file validation, safety review and owner approval are complete. Strip location metadata and preserve colour fidelity. Do not simulate a successful file scan.

Allow removal and replacement without breaking another listing. Retain assets needed for revisions and clean unreferenced files only through a reviewed process. Avoid publishing identity details that might appear on certificates.

Add tests for rejected files, unauthorised uploads, interrupted and repeated uploads, missing report, draft access, withdrawal and gallery ordering. With a database on this computer, keep files in that database, so development and tests need no account and never reach the real store. Provide a checklist for the real store.

Run relevant tests and the project checks. Fix regressions. Record changed paths, commands, actual results and pending external checks in docs/vithana/PROGRESS.md. Report the outcome and stop here. Do not push to Git, deploy the site or change production services.
