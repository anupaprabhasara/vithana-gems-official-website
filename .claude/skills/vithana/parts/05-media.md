Vithana Gems | Part 05 of 26 | Implement photography and certificate management

Read the local instructions, docs/vithana/BRIEF.md and docs/vithana/PROGRESS.md. Inspect the existing code and Git changes. Implement this part directly in the same full-stack Next.js project. Preserve prior features and unrelated edits. Resolve missing local prerequisites first. Keep secrets private and demo data isolated.

Implement the administrator’s media library and a Vercel Blob adapter. Store originals, import files, unapproved uploads and source certificates in private storage. Serve approved optimised gallery images from a separate public store using versioned names. For reports, keep even the reviewed copy private and expose it through a controlled read route that verifies current publication and approval before serving the approved redacted version. Never return private storage credentials, original URLs, private metadata or arbitrary paths.

Support multiple high-resolution photos, cover selection, drag and keyboard reorder, alt text, progress, cancel, retry and attachment to a draft. Accept JPEG, PNG and WebP photographs plus PDF or image certificates. Enforce size, count, dimensions, actual file signature and file-type constraints. Set documented limits. Issue narrow direct-upload grants after checking the administrator. Verify provider completion messages, bind uploads to a pending record and reject unsolicited attachments. Quarantine until file validation, safety review and owner approval are complete. Strip location metadata and preserve colour fidelity. Do not simulate a successful file scan.

Allow removal and replacement without breaking another listing. Retain assets needed for revisions and clean unreferenced files only through a reviewed process. Avoid publishing identity details that might appear on certificates.

Add isolated storage fixtures and tests for rejected files, unauthorised uploads, interrupted/repeated completion, missing report, draft access, withdrawal and gallery ordering. Provide local-only media support so the development catalogue can display images without paid storage. Keep it unavailable on Vercel. Provide a real integration checklist for both Blob stores. If unavailable, run local tests and leave provider verification pending.

Run relevant tests and the project checks. Fix regressions. Record changed paths, commands, actual results and pending external checks in docs/vithana/PROGRESS.md. Report the outcome and stop here. Do not push to Git, deploy the site or change production services.
