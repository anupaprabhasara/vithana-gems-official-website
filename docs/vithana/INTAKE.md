# What the owner supplies

Copy this file to a private folder and fill in the copy, for example `.local/intake/`, which Git ignores. **Do not fill it in here:** the project on GitHub is public, and proofs, permissions and unpublished prices are not. Never write passwords or keys in it.

Leave blank what you do not know. Nothing will be guessed for you, and a blank only means "not stated" on the site.

## 1. Business

| Needed | Your answer |
| --- | --- |
| Registered name and form of the business | |
| Name shown to visitors, if different | |
| Logo | Decided on 2026-12-26: "The Setting" (`LOGO.md`) |
| Who searched for trademarks similar to the logo, when, and the result | |
| Public email address | |
| Public phone number, with country code | |
| Public WhatsApp number, with country code | |
| Public address, or "do not show" | |
| Opening hours, with the time zone | |
| Social media addresses | |
| Who answers requests, and how quickly. Leave blank to promise nothing | |

## 2. Choices

Tick one in each line. The first is in use now, but only as a stand-in until you decide.

| Choice | |
| --- | --- |
| What is sold at the start | ☐ individual cut and polished gems only ☐ also other products: ______ |
| First currency shown | ☐ USD ☐ LKR |
| Phone or WhatsApp number in a request | ☐ always required ☐ optional when the buyer wants a reply by email |
| Sold gems | ☐ keep the last listed price ☐ hide the price, keep the listing |
| Buyers' details | ☐ keep until removed by hand ☐ 12 ☐ 24 ☐ 36 months after the last change |
| Address of the site | ☐ vithanagems.com ☐ www.vithanagems.com |

Decided by: ______ Date: ______

## 3. Stones

Fill in one line for each stone in `templates/stones-template.xlsx`. The first row must stay as it is, and the second sheet explains each column. Try it with one or two stones first.

- `gem_id` is permanent, for example `VG-001`.
- `price_usd` and `price_lkr` are both real asking prices, each decided by you. Neither is calculated from the other. A stone without both stays a draft.
- Leave `photo_ids`, `cover_photo_id`, `report_id`, `listing` and `revision` blank. They are filled in after the photographs are approved.
- Create the categories first, at `/admin/categories`, and use their web addresses.

Then add one line here for each stone:

| Gem ID | Photograph files, cover first | Taken by, and right to publish | Proof of origin, treatment and natural or synthetic, if claimed | Report file, and whether the laboratory allows publishing | Checked and approved for the site by, on |
| --- | --- | --- | --- | --- | --- |
| | | | | | |

- Photographs: of this very stone, true colours, JPEG, PNG or WebP, at least 800 pixels on the shorter side (2560 is better for zooming), at most 25 MB. Name them by stone and order: `VG-001-1.jpg`, `VG-001-2.jpg`.
- Reports: an image for visitors with private details covered, and the original separately. It is never shown.
- Origin, "natural" and "untreated" appear only with proof. Without it the site does not state them.

A line without the last column filled in is not published.

### Photographs to take

**For every stone.** The first two are the least; the first one becomes the cover.

| | Picture | Why |
| --- | --- | --- |
| 1 | From the front, straight on, the whole stone in the middle of a square, on plain white or light grey | Every list shows this one |
| 2 | From the side | Shows depth and cut |
| 3 | From the back | Shows how the stone is finished |
| 4 | At an angle, or a star or colour change in the light that shows it | What words cannot say |
| 5 | Close up of any inclusion or mark that a buyer should know of | Honesty prevents returns |
| 6 | Held in tweezers or beside a ruler | Shows the real size |

- Daylight or a neutral lamp, the same for all stones. No filters, and no change of colour or clarity.
- Sharp at full size, with room around the stone. No logo, text or price in the picture.
- Sold with a report: a photograph or scan of it, with private details covered.

**For the pages.** The same rule holds: your own, or with written permission to publish.

| Page | Picture | Shape |
| --- | --- | --- |
| Home, opening | Your best stone, or a few together | Square, at least 1600 pixels |
| Home, story | You or your workshop choosing, cutting or measuring stones | Any, at least 1600 pixels wide |
| Our Story | The people behind the business, and the place where stones come from, if you may show it | Any, two or three pictures |
| Buying Guide | A stone being weighed or measured | Any, optional |
| Authenticity | A stone under a loupe, or beside its report with private details covered | Any, optional |
| Shipping and Returns | A packed parcel, as buyers receive it | Any, optional |

People who can be recognised must agree in writing.

| File | Used for | Taken by, and right to publish | People in it have agreed |
| --- | --- | --- | --- |
| | | | |

## 4. Texts

Suggested drafts wait at `/admin/content` for the pages marked with a star. Read them as suggestions, not as approved text. `CONTENT.md` lists what each page must say.

| Page | Text supplied (file) | Approved by, on |
| --- | --- | --- |
| Home: headline, opening text, story, square photograph | | |
| Our Story, with facts that can be shown to be true | | |
| Buying Guide * | | |
| Authenticity * | | |
| FAQ * | | |
| Shipping and Returns: countries, carriers, insurance, costs, customs, times, returns | | |
| Privacy *, with legal advice | | |
| Terms, with legal advice | | |

## 5. Testimonials (optional)

Only real ones. The proof and the permission stay private.

| Words, exactly as written | How you know it is genuine | Buyer allowed the words on | Name and place may be shown |
| --- | --- | --- | --- |
| | | | ☐ yes ☐ no |

## 6. Accounts

Only who controls them, never a password.

| Account | Who controls it | Second factor is on |
| --- | --- | --- |
| Where vithanagems.com is registered | | ☐ |
| Vercel | | ☐ |
| MongoDB Atlas | | ☐ |
| GitHub | | ☐ |

Monthly budget for hosting and database: ______ Approved by: ______

## What happens next

Material goes into the private preview as drafts first. You look at every stone and text there, and only then is it entered for the live site.
