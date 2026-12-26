# The online trial

For the owner. The trial is the finished site on your own computer, filled with made-up stones and buyers. It uses the real online services: MongoDB Atlas and Vercel Blob. Use it to see that everything works before the shop is handed over.

- The records are in a database of their own, named `vithana_sample`. The commands below refuse every other name.
- Only this computer can open the trial. It is not on the internet, and `www.vithanagems.com` does not change.
- Everything is a sample. Stones are called "Demo", buyers have addresses ending in `example.com`, and pictures say "SAMPLE". Never enter a real buyer or a real stone.

If your computer does not know `pnpm`, write `npx pnpm@12.30.1` instead, for example `npx pnpm@12.30.1 trial`.

## Start

1. Open a terminal in the project's folder and run `pnpm trial`. Building takes about a minute.
2. When it says "Ready", open http://localhost:3104 in a **private window**. In a normal window, signing in here would sign you out of another copy of the site on this computer.
3. For the seller's side open http://localhost:3104/admin/sign-in. The password and the authenticator code are the ones you already use on this computer (`ADMIN-ACCESS.md`).
4. To stop, press Ctrl+C in the terminal. What you changed stays until you clear it.

The trial is already filled. `pnpm db:trial seed` puts every sample back as it was and brings its dates up to today. Stones, requests and texts that you made yourself stay.

## What to test yourself

Nobody has done these two yet, because they need you. Do them first.

| # | Do this | This should happen | Your result |
| --- | --- | --- | --- |
| 1 | Sign in with your password and the code from your **authenticator app** | The overview opens | |
| 2 | Sign out, then open http://localhost:3104/admin/gems | You are asked to sign in again. Do so | |
| 3 | Open Gems, **Add a gem**. Give it an ID such as TRY-1, a name such as "Demo My Test", a category, a colour and both prices, and save the draft | The draft is saved. Visitors do not see it | |
| 4 | Under **Add photographs** choose a photo of at least 800 by 800 pixels from your computer | Progress is shown, then the photo waits for your review. This is the first real upload from a browser to Vercel Blob | |
| 5 | Describe the photo, tick the box and press **Approve**, then **Publish** | The stone is at `/gems` with your photo | |
| 6 | Press **Archive** on that stone | Visitors no longer find it | |

If step 4 fails, write down the exact message and the time. The rest of the trial works without it.

## Checklist

The automatic checks of 2026-12-26 went through all of this. Tick what you have seen yourself.

### Visitor

| # | Do this | This should happen | Your result |
| --- | --- | --- | --- |
| 7 | Open the home page and each link in the menu and at the bottom | Every page opens and says that it is a sample | |
| 8 | In Gemstones choose a colour and a highest price, then another order | Only fitting stones remain, in that order | |
| 9 | Change between USD and LKR | The other price appears. Neither is worked out from the other | |
| 10 | Search for `VG-001` and open it. Open a photograph and enlarge it, then open the report | Drawings marked "SAMPLE" and a report marked as a demo | |
| 11 | Add four stones to the comparison, then a fifth | Four stand side by side. The fifth is refused | |
| 12 | Save a stone to the wishlist and open the page again | It is still there | |
| 13 | On VG-001 ask for a quotation, with an address ending in `example.com` | A reference appears. The site sends no email | |
| 14 | Open `/gems/demo-reserved` and `/gems/demo-sold` | Both can be seen, and neither offers a quotation | |
| 15 | Make the window as narrow as a phone and repeat 7 and 8 | Nothing is cut off or needs sideways scrolling | |

### Seller

| # | Do this | This should happen | Your result |
| --- | --- | --- | --- |
| 16 | In Enquiries open your request from step 13. Mark it as contacted, add a note, choose today as follow-up date, then mark it as won | Each step is recorded. The stone is still available, because winning does not sell it | |
| 17 | On VG-001 press **Mark as reserved**, then **Mark as sold**, then **Correct a mistaken sale** | Visitors see each state at once. The correction asks for a reason, which visitors never see | |
| 18 | Open the photographs of VG-002 and approve `sample-replacement.jpg` | It takes the place of the old photograph | |
| 19 | In Categories try to delete one that has stones | It cannot be deleted | |
| 20 | In Content open Our Story, change the title and save the draft. Open the preview, then publish. Then restore the earlier version and publish it | Visitors see the change only after publishing | |
| 21 | In Content open Brand and try to publish it | It is refused: the YouTube link has not been confirmed. That is on purpose | |
| 22 | In Spreadsheets open `sample-stock-and-treatment.xlsx`, read the two changes and the warning, and apply them. Then undo the import | Two stones change and change back | |
| 23 | In Reports choose several periods | Numbers and tables change. They are test figures | |
| 24 | In Personal data and on one request look at how details are removed. Try it on your own request | The name and address are gone for good, the reference stays | |
| 25 | In Settings let sold stones hide their price, save, and look at `/gems/demo-sold`. Set it back | The price is gone, then back | |

## Clear it

1. Stop the trial with Ctrl+C. While it runs, new files could arrive during clearing.
2. Run `pnpm db:trial clear`.

It first deletes from Vercel Blob every file that the trial's database names, also those you uploaded, and then empties the database. It touches no other file. If a file cannot be deleted, it names it and keeps the records, because they are the only list of the files. Run it again then. **Never empty or drop the database by hand before this**, or its files stay in the store and nobody knows which they are.

## Do not fill it again and again

Vercel's free plan allows 10,000 simple and 2,000 advanced operations a month, and closes the store for 30 days beyond that ([limits](https://vercel.com/docs/vercel-blob/usage-and-pricing)). Filling an empty trial stores 204 files, which are 204 advanced operations. Filling it while it is full stores nothing and only reads the files. Building and testing the trial in December 2026 used some 600 advanced operations. The trial uses the same store as the development site; if `www.vithanagems.com` uses it too, a closed store would hide its pictures as well.

## Handing over to the client

None of these steps has been done. Do them in this order, after the trial has passed.

1. Run `pnpm db:trial clear`. When it says that the database is empty, drop `vithana_sample` in Atlas under Browse Collections. Delete the file `.env.trial.private`.
2. Create the new live database `vithana_live`, with a user of its own, a private Blob store of its own and a new sign-in, as in `LAUNCH.md`, section 4. Never copy the trial into it.
3. Write the four values into `.env.live.private` and run `pnpm db:live indexes --from-env`. A new database has no indexes, and without them a request could be saved twice.
4. Run `pnpm config:check live --connect`. It must report no demo records and nothing to correct.
5. Go on with the rest of section 4 in `LAUNCH.md` and with `RELEASE.md`.

## When something goes wrong

| Message or problem | What to do |
| --- | --- |
| `.env.trial.private` is missing | Run `pnpm db:trial setup`. It copies `.env.local` and changes only the name of the database |
| The database user may not use `vithana_sample` | In Atlas under Database Access edit the user, add the privilege `readWrite` on the database `vithana_sample`, save, and wait a minute |
| The database could not be used | In Atlas under Network Access allow your present internet address |
| Port 3104 is in use | The trial is still running in another terminal. Stop it there |
| A change you regret | `pnpm db:trial seed` puts the samples back |
