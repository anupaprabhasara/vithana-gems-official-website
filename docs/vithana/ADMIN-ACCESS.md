# Administrator access

One person can use `/admin`. Clerk checks who they are; this site then allows only the one Clerk user ID it is configured with, and only after a second factor. Anyone else is refused, even with a valid Clerk account.

## Set up

Do this once for development and again for the production Clerk instance. Menu names are from Clerk's documentation in December 2026.

1. **User & authentication > Access mode:** choose **Invite-only** and save.
2. **Multi-factor:** turn on **Authenticator app** and **Backup codes**, then **Require multi-factor authentication**, and save. Leave "Passkeys satisfy multi-factor authentication" off, because the site also checks for the second factor.
3. **Users:** create the administrator, or send an invitation.
4. Open that user and copy the ID that starts with `user_`.
5. Put the values in `.env.local` (development) or the hosting dashboard (production), then restart or redeploy:

   ```
   NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
   CLERK_SECRET_KEY=
   CLERK_ADMIN_USER_ID=
   ```

6. Sign in at `/admin/sign-in`, set up the authenticator app, and store the backup codes somewhere safe and offline. If the site then asks for a second step, sign out and in once more.

Clerk requires a paid plan for multi-factor authentication, and for custom session lengths, in production. Both are free to try in development.

Development keys (`pk_test_`, `sk_test_`) must not be used on the live site. The two instances have different users, so the user ID differs too.

## How access is decided

`requireAdmin()` in `src/server/admin/access.ts` runs inside every private operation. It refuses when:

- any of the three values is missing or malformed;
- there is no valid session, it has expired, or MFA setup is unfinished;
- the user ID is not the configured one, or someone is impersonating that user through Clerk;
- the session never passed a second factor.

`src/proxy.ts` only reads the session for `/admin` and `/api/admin` addresses, and marks those responses as private and not for search engines. Visitors' pages never contact Clerk.

## Sessions and signing out

- **Sign out** in the admin header ends the session in that browser.
- By default Clerk ends a session after 7 days. **Sessions** in the dashboard has a shorter **Maximum lifetime** and an **Inactivity timeout**; a short inactivity timeout suits a shared or portable computer. Changes apply to new sessions only.
- Lost device: in **Users**, open the administrator and use **Revoke all devices**. The site checks short-lived signed tokens, so a revoked session can keep working until its current token expires.

## Recovery

- **Lost phone:** sign in with a backup code, then replace the authenticator from the account button in the admin header.
- **No phone and no backup codes:** someone with access to the Clerk dashboard opens **Users**, selects the administrator, and removes the method under **Two step verifications**. Clerk asks for a new one at the next sign-in. Revoke all devices as well if the phone was stolen.
- **Replacing the administrator:** create the new user, change `CLERK_ADMIN_USER_ID`, redeploy, then delete the old user. The old account loses access as soon as the new value is live.

The Clerk dashboard account can undo all of these protections. Give it its own strong password and MFA, and keep its recovery details with the owner.

## Changing the secret key

Do this if the key may have been exposed. Old and new keys work side by side, so there is no downtime.

1. In the Clerk dashboard, choose the right environment and open **API keys**.
2. Under **Secret keys**, choose **Add new key** and copy it.
3. Replace `CLERK_SECRET_KEY` everywhere it is set, then redeploy.
4. Sign in to `/admin`, and check that the new key shows recent use.
5. Delete the old key.
