# Running the shop

For the owner of Vithana Gems. No technical knowledge is needed. Words in **bold** are exactly what you see on the screen. The pictures show made-up stones and buyers.

**Before you start:** the shop has not been opened officially yet. What is still missing is in `RELEASE.md`. To practise without any risk, follow "Start" in `ACCEPTANCE.md`.

| I want to | Go to |
| --- | --- |
| Sign in, or get back in | [1](#1-signing-in) |
| Add a stone and show it to visitors | [2](#2-adding-a-stone) |
| Reserve, sell or correct a sale | [3](#3-reserving-and-selling) |
| Choose what the home page shows | [4](#4-featured-stones) |
| Answer a buyer | [5](#5-requests-from-buyers) |
| Change a text or add a testimonial | [6](#6-texts-and-testimonials) |
| Change many stones at once | [7](#7-spreadsheets) |
| See how the shop is doing | [8](#8-reports) |

## 1. Signing in

1. Open `/admin/sign-in` on the site, for example `https://vithanagems.com/admin/sign-in`.
2. Enter your **Password** and the six digits from your authenticator app under **Authenticator code**. Choose **Sign in**.
3. When you have finished, choose **Sign out** at the top right.

You stay signed in for 12 hours. Each code works once; if it is refused, wait for the next one. After ten tries within an hour, wait until the next hour.

**You cannot get in?** There is no "forgot password" link and no email. Whoever looks after the hosting makes a new password and a new key for the app, as described in `ADMIN-ACCESS.md`. The old ones stop working at once. Do the same if your phone or password is lost or stolen.

![The overview](images/overview.jpg)

**Overview** opens first. It shows what waits for you, how many stones are available, and which drafts are unfinished. **The site sends no email and no alert.** A number beside **Enquiries** is the only sign of a new request, so look every day.

## 2. Adding a stone

### A category, once

1. Open **Categories**. Under **Add a category** enter the **Name** and the **Web address**: small letters, numbers and hyphens, for example `blue-sapphires`.
2. Leave **Active: can hold published listings** ticked, and choose **Add category**.

**Up** and **Down** change the order that visitors see.

### The stone

1. Open **Gems** and choose **Add a gem**.
2. Enter your own number under **Reference**, for example `VG-101`. **It can never be changed.**
3. Choose the **Category** and enter the **Name**. Add the weight, sizes and other facts that you know. Leave the rest blank: visitors then read "Not specified".
4. Under **Origin and treatment**, visitors see an origin, "Natural" or "Untreated" only if you also write down your evidence. The evidence stays private. Treatments and synthetic stones are always shown. If you write **Treatment details**, also choose the treatment they describe: a stone whose details would stay hidden cannot be published.
5. Enter **Price in USD** and **Price in LKR** without commas. You decide each one. The site never works one out from the other.
6. Choose **Save draft**. Only you can see it so far.

### Its photographs

1. In the saved stone, use **Add photographs**. JPEG, PNG or WebP, up to 25 MB, at least 800 pixels on the shorter side.
2. Under each photograph open **Details and review**, look at **Open at full size**, and write a short **Description** of what it shows.
3. Tick the sentence that you may use the photograph and it shows this stone. Choose **Approve**.
4. Select **Cover** on the best one, change the order with **Earlier** and **Later**, and choose **Save order and cover**.

<img src="images/photograph-review.jpg" alt="Reviewing a photograph" width="240">

**All your files** are under **Media**, also those for pages and banners. **Waiting for your review** lists what still needs a decision. **Withdraw** hides a photograph everywhere, but the cover of a published stone must be changed first.

### A laboratory report, if there is one

1. Make a picture of the report, and **cover names, addresses and other personal details in it** before you upload it.
2. Under **Laboratory report** enter the **Laboratory** and the **Report number**, and choose **Save changes**.
3. Upload the picture with **Add a report for visitors**.
4. **It now waits further up the page**, under **Photographs**, in the list **Not in the listing yet**. If you do not see it, reload the page.
5. Open it at full size, tick the sentence, and choose **Approve**. Visitors can open the report once the stone is published.

### Publishing

1. Choose **Preview** to see the page as visitors will.
2. Choose **Publish**. If the button is grey, the list beside it says what is missing: a name, an active category, an approved cover or a price.

![The gem editor](images/gem-editor.jpg)

Later changes to a published stone are visible as soon as you choose **Save changes**. **Unpublish** hides a stone and keeps it as a draft. **Archive** puts it away. Stones are never deleted.

## 3. Reserving and selling

Open the stone under **Gems** and go to **Availability**. Changes there work at once.

| Button | What visitors see |
| --- | --- |
| **Mark as reserved** | "Reserved". They can no longer ask for a quotation |
| **Release: available again** | Available, and they can ask again |
| **Mark as sold** | "Sold". The page stays, without a request button |

What you were really paid is never asked for and never shown. Whether the last listed price stays on a sold stone is your choice under **Settings**.

**A sale recorded by mistake:** open **Correct a mistaken sale**, choose the right availability, write **What went wrong**, tick **I confirm that this stone was not sold**, and choose **Correct availability**. The reason stays in the private history. If a request was marked as won, open it and correct its status too.

![Correcting a mistaken sale](images/mistaken-sale.jpg)

## 4. Featured stones

1. Open **Content**, then **Featured stones**.
2. Choose **Add stone**, select a stone, and repeat. **Up** and **Down** change the order.
3. Choose **Save draft**, then **Preview the saved draft**.
4. Tick **I have checked the preview. It is true and approved for visitors.** and choose **Publish**.

A stone leaves the home page by itself when it is reserved, sold or unpublished. As long as you have never published a list, the home page shows the stones with **Featured on the home page** ticked in their editor.

## 5. Requests from buyers

1. Open **Enquiries**. **Quotation requests** and **General messages** are two lists. Open one by its reference, such as `Q-7KWM-3HTR`.
2. Compare the **Offer** with the **Listed price when asked**. Both stay as they were, even if you change the price later.
3. Under **Contact** choose **Write an email**, **Open WhatsApp** or **Call**. Your own app opens. **The site itself sends nothing**, and an email or message leaves only when you send it.
4. Then record it: **Mark as contacted**, and later **Mark as quoted**, **Mark as won** or **Mark as lost**. A message has **Mark as replied** and **Mark as closed**.
5. Write what you agreed under **New note** and choose **Add note**. Only you see notes, and they cannot be changed.
6. To be reminded, enter a day under **Follow up on** and choose **Save date**. On that day it appears on the **Overview**.

![A quotation request](images/enquiry.jpg)

- **A request does not reserve the stone.** Use **Mark as reserved** if you want to hold it.
- **Won does not sell the stone.** After **Mark as won** a second button appears, for example **Mark VG-101 as sold**. Use it when the sale is certain.
- The search finds references, stones and subjects, but not names or email addresses.
- **Somebody asks you to remove their details:** open the request, choose the **Reason** and **Remove personal details**. This cannot be undone. Look for other requests from the same person as well.

## 6. Texts and testimonials

Every text works the same way: open it under **Content**, change it, choose **Save draft**, look at **Preview the saved draft**, tick the sentence below it, and choose **Publish**. Visitors see the old text until then. **Withdraw** takes it away again, and **Restore** in the history brings back an earlier version as a draft.

Contact details, links and small print are under **Brand and contact details**. **Before the site opens**, at the top of **Content**, lists what is still missing. More about each text is in `CONTENT-EDITING.md`.

**A testimonial.** Use only real words from a real buyer who agreed.

1. Open **Content**, then **Testimonials**, and choose **Add testimonial**.
2. Enter **The buyer's words** exactly as they were written.
3. Tick **The buyer allowed me to publish these words**. A name or place needs a second tick, **The buyer allowed me to publish this name and place**.
4. Fill in **How you know it is genuine** and **When and how the buyer agreed**. Only you see these two.
5. Tick **Show to visitors**, then save, check and publish as above.

## 7. Spreadsheets

1. Open **Spreadsheets**. Choose **Download** for your present stones, or an empty template for new ones.
2. Change the file in Excel. **A blank cell changes nothing.** Leave `gem_id` and `revision` as they are.
3. Choose your file under **Upload changes**, then **Check the file**. Nothing is saved yet.
4. Read the review. If a line has a problem, correct your file and upload it again.
5. Tick **I have checked the changes below** and choose **Apply the changes**. Keep the page open until it says **Finished**. Or choose **Discard this review**.

![Reviewing a spreadsheet](images/spreadsheet-review.jpg)

New stones always arrive as private drafts: add photographs and publish each one yourself. Changes to published stones are visible at once. To go back, open the import and choose **Review undoing this import**. All rules are in `SPREADSHEETS.md`.

## 8. Reports

Open **Reports** and choose a period.

| Figure | What it means |
| --- | --- |
| **Gemstone page views** | How often pages were opened, not how many people came. Your own visits do not count while you are signed in |
| **Quotations per 100 views** | How often a look became a request |
| **Closed quotations won** | Won requests among those that were won or lost |
| **Time to first answer** | From the request until you first marked it as contacted, quoted, won or replied. It is right only if you record your answers |
| **Page speed** | Good when at least 75% of the readings are good |

"No data" means that there is nothing to work out yet. It does not mean zero. A few visits say little. There is no figure for revenue, because the site does not know what you were paid.

If the page says **test figures**, you are not looking at the real site, or the real site is not set up correctly. Tell whoever looks after it.

## When something is wrong

| What you see | What to do |
| --- | --- |
| "This was changed elsewhere" | The same thing is open in another window. Choose which version to keep. Nothing was overwritten |
| A stone is missing from the site | Open it under **Gems**. It must say **Published**, and its category must be active |
| No requests for a long time | Ask for a quotation yourself and see whether it arrives. Then remove its details with the reason **Trial or unwanted request** |
| Anything else | Write down the page, the time and the exact words, and tell whoever looks after the site. They use `OPERATIONS.md` |

Never send anyone your password, a code or the key of your app, not even the person who looks after the site.

## Your routine

| When | What |
| --- | --- |
| Every working day | **Overview**: new requests, new messages and follow-ups. Answer, then record the answer |
| Every week | Finish or discard drafts. Check that reserved stones are still reserved, and that sold ones are marked. Ask for the weekly backup |
| Every month | **Reports** for the last 30 days. **Personal data** for older requests. Read your own prices, contact details and policies once as a visitor |
