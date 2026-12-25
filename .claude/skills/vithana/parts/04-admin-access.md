Vithana Gems | Part 04 of 26 | Secure the single administrator account

Read the local instructions, docs/vithana/BRIEF.md and docs/vithana/PROGRESS.md. Inspect the existing code and Git changes. Implement this part directly in the same full-stack Next.js project. Preserve prior features and unrelated edits. Resolve missing local prerequisites first. Keep secrets private and demo data isolated.

Build /admin/sign-in, /admin and a responsive admin shell with one administrator. Build sign-in with Node.js crypto and MongoDB: a long password stored only as a scrypt hash, and a code from an authenticator app (RFC 6238). Both values live in the environment and come from one local setup command that prints them once. Do not create customer registration, public admin signup, default passwords or a shared access code. Document setup, recovery, session length, sign-out and changing the credentials.

Write a server-only requireAdmin() guard that checks a random session token, stored in MongoDB only as a hash. Sessions expire, end on sign-out and end when either credential changes. Use an HttpOnly, Secure, SameSite cookie. Accept each code once, limit attempts, and do not let strangers lock the owner out. Deny access when configuration is absent. Apply the guard at every protected data operation, server action, handler and upload, including future modules. Keep access checks close to private data. A hidden menu is insufficient. Ensure private responses are never shared via caches, indexing or public layouts.

Provide admin navigation for inventory, enquiries, content, reports and settings as those modules become available. Show a useful signed-in landing view with live stock counts if available. Handle signed-out and unauthorised states without revealing records. Keep sign-in code out of the storefront so catalogue browsing remains anonymous.

Test no session, a wrong password, a wrong or repeated code, too many attempts, an expired or ended session, changed credentials, missing configuration and authorised access. Keep test credentials inside tests. No runtime bypass flag or query parameter. Verify guest browsing still works.

Run relevant tests and the project checks. Fix regressions. Record changed paths, commands, actual results and pending external checks in docs/vithana/PROGRESS.md. Report the outcome and stop here. Do not push to Git, deploy the site or change production services.
