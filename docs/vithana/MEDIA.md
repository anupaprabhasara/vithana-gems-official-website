# Photographs and reports

## How a file reaches visitors

1. **Upload.** The administrator's browser sends the file straight to private storage, using a permission that covers one name, one type and one size for 60 minutes.
2. **Checks.** The server reads the real file type, size and dimensions, then draws a clean copy without location, camera or author data. The colour profile is kept. A file that fails is refused with a reason.
3. **Review.** The owner opens the clean copy and approves or refuses it. **No virus scan takes place**, and the screens say so. Visitors only ever receive the redrawn image, never the uploaded file.
4. **Approval.** A photograph is copied to the public store under a new name. A report stays private: `/api/gems/[slug]/report` checks publication and approval on every request.

| Kind | Accepted | Who can see it |
| --- | --- | --- |
| Photograph | JPEG, PNG, WebP | Everyone, once approved and in a published listing |
| Report for visitors | JPEG, PNG, WebP | Everyone, once approved, while the listing is published with a laboratory and report number |
| Original report | PDF, JPEG, PNG, WebP | The administrator only |

The visitor's report must be an image. In a PDF, text under a black box can often still be copied; in an image it is gone. Cover personal details before uploading it.

## Limits

These are in `src/lib/media.ts`: 25 MB per file; at least 800 pixels on the shorter side for photographs and visitor reports; 64 megapixels at most; 30 photographs per listing; 20 files at a time; 60 open uploads. Clean copies are at most 2560 pixels wide or high for photographs and 3200 for reports. Transparent areas become white. CMYK and animated images are refused.

## Removing files

- **Remove** takes a photograph out of one listing. Other listings keep it.
- **Replace** keeps the old photograph until the new one is approved.
- **Withdraw** hides a file everywhere and deletes its public copy. The cover of a published listing must be changed first. Vercel's cache can keep a deleted file for about a minute, and resized versions for several hours. Someone who already saved a photograph still has it.
- **Unused files** lists files refused or withdrawn over 30 days ago, and unfinished uploads. Only files that no listing uses appear, and nothing is deleted until the administrator selects it.

## On your own computer

With the local database running (see `README.md`), files are kept in `.local/media` and no account is needed. `pnpm db:seed` adds labelled stand-in pictures and `pnpm db:reset` deletes all local files. This is switched off in production builds, on Vercel, and whenever the database is not on this computer.

## Setting up Vercel Blob

Two separate stores are needed. The site uses neither until both keys are present and belong to different stores. `BLOB_READ_WRITE_TOKEN` is not used.

1. In the Vercel project, open **Storage**, create a **Blob** store with **Private** access. Tick the option that adds a read-write token, and set the custom environment variable prefix to `BLOB_PRIVATE`.
2. Create a second store with **Public** access and the prefix `BLOB_PUBLIC`.
3. Check that the project now has `BLOB_PRIVATE_READ_WRITE_TOKEN` and `BLOB_PUBLIC_READ_WRITE_TOKEN`. If the names differ, add these two by hand.
4. Redeploy. The public store's address is fixed during the build.

Use different stores for preview and production, so tests never touch live files.

## Integration checklist (not done yet)

Run this on a preview deployment with preview stores and a preview database.

- [ ] `/admin/media` no longer says that storage is not set up.
- [ ] A photograph over 10 MB uploads with visible progress; cancelling and trying again both work.
- [ ] The function log shows a 204 from `/api/media/completed`. Deployment protection on previews can block this message; the browser then triggers the same check.
- [ ] Closing the tab right after an upload still leads to "Waiting for your review".
- [ ] The original's address in the private store answers 401, 403 or 404 without a key.
- [ ] After approval the photograph appears through the site's image resizing, and its colour matches the original on a wide-gamut screen.
- [ ] After withdrawal, its public address stops working within a few minutes.
- [ ] An approved report opens at `/api/gems/[slug]/report`, and answers 404 after withdrawal or when unpublished.
- [ ] A 60-megapixel photograph is checked within the function's 60 seconds and memory limit.
- [ ] Deleting an unused file removes it from the private store.
