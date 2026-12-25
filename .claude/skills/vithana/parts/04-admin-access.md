Vithana Gems | Part 04 of 26 | Secure the single administrator account

Read the local instructions, docs/vithana/BRIEF.md and docs/vithana/PROGRESS.md. Inspect the existing code and Git changes. Implement this part directly in the same full-stack Next.js project. Preserve prior features and unrelated edits. Resolve missing local prerequisites first. Keep secrets private and demo data isolated.

Build /admin/sign-in, /admin and a responsive admin shell with one provisioned administrator. Use Clerk invite-only access with MFA unless the repository has an equivalent managed identity provider. Verify the installed SDK's current server-side guidance and document provider settings, account recovery, session expiry, logout and secret rotation. Do not create customer registration, public admin signup, default passwords or a shared access code.

Write a server-only requireAdmin() guard that checks a valid provider session and one configured immutable user ID. Document how MFA is enforced at the provider, including recovery. Deny access when configuration is absent, the user is wrong or required authentication is incomplete. Apply the guard at every protected data operation, server action, handler and upload grant, including future modules. Keep access checks close to private data. A hidden menu is insufficient. Ensure private responses are never shared via caches, indexing or public layouts.

Provide admin navigation for inventory, enquiries, content, reports and settings as those modules become available. Show a useful signed-in landing view with live stock counts if available. Handle signed-out and unauthorised states without revealing records. Isolate the authentication provider from the storefront so catalogue browsing remains anonymous.

Test unauthenticated, wrong identity, expired session, missing configuration and authorised access using supported test fixtures. Keep mock identities inside tests. No runtime bypass flag, query parameter or test password. If credentials are missing, document the exact integration check still pending. Verify guest browsing still works.

Run relevant tests and the project checks. Fix regressions. Record changed paths, commands, actual results and pending external checks in docs/vithana/PROGRESS.md. Report the outcome and stop here. Do not push to Git, deploy the site or change production services.
