# Trying out the release candidate

For the owner. It takes about 45 minutes. You try the main things a visitor and the seller do, and write down what you see. Everything here is made up: the stones, the prices and the buyer.

**No private preview is online yet.** An empty copy is public at `www.vithanagems.com` (`RELEASE.md`); do not use it for this trial. Until there is a preview, the site is tried on the computer that holds the project. Phones cannot reach it there, so the checks on real phones wait for the online preview.

**Nobody has accepted anything yet.** The boxes are empty until you fill them in. Automatic tests are not your approval.

## Start

1. Open the project in a terminal and run `pnpm build`, then `pnpm demo`. Wait for the word "Ready".
2. For the visitor, open http://localhost:3102 in a private window. Make the window as narrow as a phone where the list says "narrow".
3. For the seller, open http://localhost:3102/admin/sign-in in a normal window.
   - Password: `test-only-password`
   - Code: open http://127.0.0.1:3103/code in another tab. It shows a new code each time it is loaded; use it within half a minute.
4. When you have finished, press Ctrl+C in the terminal. Everything you entered is thrown away.

This password belongs to the trial only, and works nowhere else. Never enter real buyers or real stones here. Photographs are drawings marked "SAMPLE".

The list below starts with empty pages and an empty inbox. To look at the finished pages, a full inbox and reports instead, start with `pnpm demo --full`. The numbers in the list do not fit then.

## Checklist

Write "yes", or what happened instead, in the last column.

### Visitor

| # | Do this | This should happen | Your result |
| --- | --- | --- | --- |
| 1 | **Phone.** In the narrow window open the home page, then **Menu**, then **Gemstones**. Scroll and open a stone | Nothing is cut off or needs sideways scrolling. The menu closes by itself | |
| 2 | **Filters.** On Gemstones open **Filters**. Open Colour and tick Blue, enter 800 as the highest price in USD, choose **Apply** | Two stones remain. Both filters stand above the list. **Clear all** brings back 30 stones | |
| 3 | **Search.** Search for `VG-001` | Only Demo Blue Sapphire is found | |
| 4 | **Currency.** Open Demo Blue Sapphire. Switch between USD and LKR, then look at the list | USD 850.00 or LKR 265,000.00. Every price on every page follows, and the two are never mixed | |
| 5 | **Photographs.** Click the large photograph. Zoom in, drag, go to the next one, then press Escape | It fills the screen, zooms to 400% at most, and returns you to the same place | |
| 6 | **Comparison.** Choose **Compare** on four stones, then on a fifth. Open Compare | Four stones side by side. The fifth is refused with an explanation. Missing facts read "Not specified" | |
| 7 | **Wishlist.** Save two stones, reload the page, open Wishlist, remove one and choose **Undo** | Both are still there after reloading. The removed one comes back | |
| 8 | **Quotation.** On VG-001, in LKR, choose **Request a quotation**. Use the name Trial Buyer, the email `buyer@example.com`, the country Sri Lanka, a reply by email, the number `+94 77 123 4567` and an offer of 250,000 | The page confirms with a reference that begins with Q. Write it down. It says that the seller replies personally and that the stone is not held for you | |

### Seller

| # | Do this | This should happen | Your result |
| --- | --- | --- | --- |
| 9 | **Inbox.** Sign in and open **Enquiries** | One new request with your reference, the offer of LKR 250,000.00 and the listed price of LKR 265,000.00 | |
| 10 | **Follow-up.** Open it. Choose **Mark as contacted**, add a private note, and save today as the follow-up date | The history lists the step. **Overview** shows one follow-up that is due | |
| 11 | **Reserve.** Under **Gems** open VG-001 and choose **Mark as reserved**. Reload the stone as the visitor | It reads "Reserved" and no longer takes requests | |
| 12 | **Release and sell.** Choose **Release: available again**. In the request choose **Mark as won**, then **Mark VG-001 as sold** | Winning alone does not sell the stone. After the second button visitors read that it has been sold, and the page stays | |
| 13 | **Correct a mistake.** In VG-001 open **Correct a mistaken sale**, say what went wrong, confirm and correct it | It is available again, and the reason is in the private history | |
| 14 | **Text.** Under **Content** open Contact. Change the title, **Save draft**, preview it, tick that you checked it and **Publish** | Visitors see the old title until you publish, and the new one afterwards | |
| 15 | **Testimonial.** Under **Content** open Testimonials and choose **Add testimonial**. Enter made-up words, tick only **Show to visitors**, save the draft and try to publish it | It is refused: the permission, and how you know it is genuine, are missing. Fill them in, publish, and only the words appear at `/testimonials`, without your private notes | |
| 16 | **Spreadsheet.** Under **Spreadsheets** upload `docs/vithana/samples/sample-stones.xlsx` and choose **Check the file** | A review of three new stones. Nothing is saved yet. **Discard this review** leaves the stock as it was | |
| 17 | **Sign out**, then open `/admin` again | The sign-in page | |

Item 15 only tries the form. On the real site publish a testimonial only from a real buyer who agreed.

## Your decision

| Question | Your answer |
| --- | --- |
| What must change before the site opens? | |
| What can wait? | |
| Do you accept this version as the one to release? Yes, or not yet | |
| Name and date | |
| Version you tried (`git log -1 --format=%h`) | |

A yes here accepts the version. Opening the site to the public (Part 25) needs its own yes.
