# Administrator access

One person can use `/admin`, with a password and a six-digit code from an authenticator app. The site checks both itself. No outside sign-in service is involved.

## Set up

Do this once for your own computer and again, with new values, for the live site.

1. Run `pnpm admin:setup`. It prints a new password, an authenticator key and two settings. They are shown once and stored nowhere.
2. Save the password in a password manager.
3. Add the key to an authenticator app as a time-based account.
4. Put the two settings in `.env.local`, or in the hosting settings for the live site, then restart:

   ```
   ADMIN_PASSWORD_HASH=
   ADMIN_TOTP_SECRET=
   ```

5. Run `pnpm db:indexes` once if the database is new. One of the indexes makes each code usable only once.
6. Sign in at `/admin/sign-in`.

The first setting is a hash, from which the password cannot be read. The second is the authenticator key itself, so treat it like a password.

## How access is decided

`requireAdmin()` in `src/server/admin/access.ts` runs inside every private operation, and first of all in `adminRoute()` for every address under `/api/admin`. It refuses when either setting is missing or malformed, and when the browser has no current session.

- A session lasts 12 hours. The browser holds a random value in a cookie that scripts cannot read; the database holds only its hash.
- A session also ends on **Sign out**, and when the password or key is changed.
- Each code works once, and may be up to 30 seconds early or late.
- One network address may try 10 times an hour. After the right password, 20 codes an hour may be tried in total. The page then keeps saying "not correct" without giving the reason, because the reason would confirm the password.

`src/proxy.ts` marks admin responses as private and not for search engines. It does not decide access.

## Recovery

There is no "forgot password" link. Whoever controls the hosting settings can always get back in:

- **Lost password or phone, or a leaked value:** run `pnpm admin:setup` again, replace both settings and restart. Every earlier session ends at once.
- **Lost or stolen computer:** do the same.
- **New administrator:** do the same, and give the new values to that person only.

Other keys, backups and outages: `RECOVERY.md`. What is protected and how: `SECURITY.md`.

The hosting account can undo all of these protections. Give it its own strong password and second factor.
