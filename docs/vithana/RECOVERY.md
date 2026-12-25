# Backup and recovery

Two things cannot be made again: the records in MongoDB and the files in Vercel Blob. The code is in Git, and the passwords are replaced rather than recovered.

## Back up

```bash
pnpm db:backup
```

For the live site, use `pnpm db:live backup --from-env`, which reads `.env.live.private` (see `LAUNCH.md`).

`pnpm db:backup` uses the database and the Blob store named in `.env.local`, only reads from them, and saves everything in a new folder under `.local/backups/`, with a checksum for each file. Sign-in sessions and hourly limits are left out. Watch for the line "Not in the file store": an unfinished upload is harmless there, an approved photograph is not.

**A backup holds buyers' names and contact details.** Move it to encrypted storage that only the owner can open, away from this computer, and delete the copy here. Never commit or email it.

Suggested, until the owner decides: once a week, before every import, before every release, and the last four kept. Atlas can also make its own backups on some plans; check what the chosen plan includes. Vercel Blob keeps no earlier versions that this project relies on.

## Try a restore

A backup counts only once it has been restored. With `pnpm db:start` running in another terminal:

```bash
pnpm db restore .local/backups/<folder>
```

This fills a separate local database, `vithana_dev_restore`, which is emptied first. Your ordinary local data and the live database are not touched. To look at it, set this in `.env.local` for a moment and restart `pnpm dev`:

```
MONGODB_URI=mongodb://127.0.0.1:27117/vithana_dev_restore?replicaSet=vithana
```

Check a few stones, their photographs and one request, then put the old line back. The copy holds personal details too: empty it with `pnpm db reset --rehearsal`.

Done on 2026-12-25 with demo data. **A backup of the real Atlas database and Blob store has not been made or tried yet.**

## Restore the live site

1. Create a **new, empty** database in Atlas and, if files were lost, a new private Blob store. Leave the damaged ones as they are.
2. In a terminal, set `MONGODB_URI` and `BLOB_PRIVATE_READ_WRITE_TOKEN` to the new ones.
3. Run `pnpm db restore <folder> --from-env`. It checks every file first, refuses a database that already holds records, and creates the indexes.
4. Repeat the removals of personal details made since the backup. The list is under **Personal data** in the old database, if it can still be read. Otherwise go by your own notes.
5. Point the hosting settings to the new database and store, restart, and check the site.

Anything entered after the backup is lost: compare new enquiries with your own mail and WhatsApp.

## Something was changed by mistake

| Mistake | Way back |
| --- | --- |
| Text, banner or link | **Restore** in the item's history |
| Spreadsheet import | **Undo** on the import |
| Stone archived or unpublished | Restore or publish it again |
| Sale recorded by mistake | Correct it in the gem editor, with a reason |
| Photograph withdrawn | Approve it again |
| Unused file deleted, or personal details removed | Only from a backup |

## A key or password leaked

Act on the one concerned, then look for changes you did not make.

| Leaked | What to do |
| --- | --- |
| Administrator password or authenticator key | `pnpm admin:setup`, replace both settings, restart. Every session ends. See `ADMIN-ACCESS.md` |
| MongoDB address | In Atlas give the database user a new password, change `MONGODB_URI`, restart, and check that the old one is refused. Limit the network access list as far as the host allows |
| Blob token | In Vercel create a new token for the store, change `BLOB_PRIVATE_READ_WRITE_TOKEN`, restart, and revoke the old one |
| Hosting, Atlas, Vercel or domain account | New password and second factor, sign out other sessions, then all three rows above |

If somebody may have read buyers' details, write down what happened and when, and take legal advice about telling the persons concerned.

Change all keys as well when somebody who knew them leaves.

## A new version does not work

Go back to the previous version in the hosting service first and look for the cause afterwards. The database does not need to go back: this project only adds fields and indexes. Until the new version works, change nothing in the admin area that you can put off, because the old version does not know the newest settings.

## An outage

| What is down | What visitors see | What to do |
| --- | --- | --- |
| MongoDB | Pages open with standard texts, but no stones; forms say that nothing was confirmed, and sending again is safe | Check the Atlas status and the network access list |
| Vercel Blob | Stones and prices without photographs; reports cannot be opened; uploads fail | Check the Vercel status and the token |
| Host | Nothing | Check the host's status |
| Sign-in only | Nothing | `/admin/sign-in` says whether it is not set up. Check both `ADMIN_` settings and the clock of the phone |

Tell buyers through the usual mail and WhatsApp. The site itself sends nothing.
