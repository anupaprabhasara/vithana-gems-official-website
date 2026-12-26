# Photographs and reports

Files are kept in one private Vercel Blob store. Nobody can open a file there without the key; visitors get approved files only through the site.

## How a file reaches visitors

1. **Upload.** The administrator's browser sends the file straight to the store, with a permission that covers one name, one type and one size for 60 minutes. The browser then asks the server to check it. If the tab was closed too early, use **Check again** in the "Upload not finished" list at `/admin/media`.
2. **Checks.** The server reads the real file type, size and dimensions, then draws a clean copy without location, camera or author data. The colour profile is kept. A file that fails is refused with a reason.
3. **Review.** The owner opens the clean copy and approves or refuses it. **No virus scan takes place**, and the screens say so. Visitors only ever receive the redrawn image, never the uploaded file.
4. **Approval.** A photograph gets a public address, `/photos/<name>.jpg`, with a new name for each approval. A report has no address of its own: `/api/gems/[slug]/report` checks publication and approval on every request.

| Kind | Accepted | Who can see it |
| --- | --- | --- |
| Photograph | JPEG, PNG, WebP | Everyone who has its address, once approved. Pages show it only in a published listing |
| Report for visitors | JPEG, PNG, WebP | Everyone, once approved, while the listing is published with a laboratory and report number |
| Original report | PDF, JPEG, PNG, WebP | The administrator only |

The visitor's report must be an image. In a PDF, text under a black box can often still be copied; in an image it is gone. Cover personal details before uploading it.

## Limits

These are in `src/lib/media.ts`: 25 MB per file; at least 800 pixels on the shorter side for photographs and visitor reports; 64 megapixels at most; 30 photographs per listing; 20 files at a time; 60 open uploads. Clean copies are at most 2560 pixels wide or high for photographs and 3200 for reports. Transparent areas become white. CMYK and animated images are refused.

## Pictures that come with the project

All were made for this project, by hand or by its own code. **None was taken from a library or another site**, so none needs a licence or a credit, and no page links to a picture elsewhere.

| Picture | Where | Source | Visitors see it |
| --- | --- | --- | --- |
| Logo | `src/components/site/logo-drawing.tsx`; its files and the unused proposals in `docs/vithana/logos/` | Drawn for the project. Letters from Cormorant Garamond, SIL Open Font License | Yes |
| Line drawing of an oval cut | `src/components/home/stone-drawing.tsx` | Drawn by code | Only while the home page has no photograph and no stone |
| Small symbols (menu, wishlist, comparison) | `src/components/ui/icon.tsx` | Simple lines in the code. No icon library is installed | Yes |
| Browser icons and sharing picture | `src/app/favicon.ico`, `icon.png`, `apple-icon.png`, `public/share.png` | Drawn from the logo's files. The words below it in Source Sans 3, SIL Open Font License | Yes |
| Sample stones, by cut and side, sample report, three sample pictures for pages | `scripts/stand-ins.ts` | Drawn by code. Each says "SAMPLE" or "DEMO REPORT" | Never: only in local and test databases and in the online trial, which only its own computer can open |
| Screens in the owner's guide | `docs/vithana/images/` | Photographs of this site with made-up data | No |

A picture from someone else needs a licence for commercial use. Keep a copy of the licence, store the file here or upload it, and add a line to this table with its author, source and licence. Never show a bought or free picture of a gem as a stone for sale. The photographs that the owner has to supply are listed in `INTAKE.md`.

## On your own computer

With the local database running (see `README.md`), files are kept in that database and Vercel Blob is never used, even if its key is set. With any other database, such as Atlas, files go to Vercel Blob, also under `pnpm dev`. Without a valid key uploads are refused with a message.

## Setting up Vercel Blob

1. In the Vercel project, open **Storage** and create a **Blob** store with **Private** access. Tick the option that adds a read-write token, and set the custom environment variable prefix to `BLOB_PRIVATE`.
2. Check that the project now has `BLOB_PRIVATE_READ_WRITE_TOKEN`. For `pnpm dev` with Atlas, put the same name in `.env.local`.
3. Use different stores for testing and for the live site.

A second, public store is not needed. Blob storage and traffic are billed by Vercel beyond the plan's allowance; check the current limits before launch. `pnpm db:backup` saves them together with the database; see `RECOVERY.md`.

## The online trial

`pnpm db:trial seed` stores 204 drawn files in the store of `.env.local`, and `pnpm db:trial clear` deletes exactly the files that the trial's database names (`TRIAL.md`). On 2026-12-26 writing, reading, showing and deleting them worked with the real store. The browser's own upload was not part of that.

## Integration checklist (not done yet)

- [ ] A photograph over 10 MB uploads with visible progress; cancelling and trying again both work.
- [ ] The file's address in the store does not open without the key.
- [ ] After approval the photograph appears in its listing; after withdrawal its address answers 404.
- [ ] An approved report opens at `/api/gems/[slug]/report`.
- [ ] Deleting an unused file removes it from the store.

## Removing files

- **Remove** takes a photograph out of one listing. Other listings keep it.
- **Replace** keeps the old photograph until the new one is approved.
- **Withdraw** hides a file everywhere, and its public address stops working. The cover of a published listing must be changed first. A page or banner simply shows no photograph. Browsers may keep a copy for five minutes, and resized versions can remain on the server for several hours. Someone who already saved a photograph still has it.
- **Cancel** stops the upload and deletes what has arrived.
- **Unused files** lists files refused or withdrawn over 30 days ago, and unfinished uploads. Only files that no listing and no site content uses appear, and nothing is deleted until the administrator selects it.
