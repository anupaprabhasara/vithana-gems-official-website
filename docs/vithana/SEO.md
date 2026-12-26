# Search engines and shared links

How the site presents itself to search engines and link previews, and what to check after launch. The code is in `src/lib/seo.ts`, `src/app/sitemap.ts`, `src/app/robots.ts` and `next.config.ts`.

## What the owner can edit

- Each page: search title, search description and sharing image, in the last part of its editor at `/admin/content`. Without them the title of the page, its opening text and the wordmark picture are used. The home page puts "Vithana Gems" in front of its title.
- Each stone: its name, description and cover photograph make its search result and its preview. There are no separate search fields.
- Each category: its name, which is also the main heading of its page, and its description.

## What may appear in search

| Address | In search | In the sitemap |
| --- | --- | --- |
| Home, catalogue, contact and the owner's published pages | Yes | Yes |
| A category, `/gems?category=...`, while it has a published stone | Yes | Yes |
| A published stone, whether available, reserved or sold | Yes | Yes |
| Filters, searches, other orders and later pages of the catalogue | No, but links are followed | No |
| Wishlist and comparison | No | No |
| Drafts, archived stones and withdrawn pages | They answer 404 | No |
| Administration, sign-in, previews of drafts, `/api` and reports | No | No |
| Any address other than `vithanagems.com` and `www.vithanagems.com` | No, every answer says "noindex" | |

- Every page names one canonical address on `https://vithanagems.com`, without currency or other additions.
- The sitemap is read from the database for each request, so publishing, archiving and renaming show at once. It gives no dates, because a stone's record also changes with each quotation request.
- `robots.txt` blocks nothing. A blocked address can still be listed, because the search engine never sees its "noindex". Private data is protected by sign-in, never by these rules.

## Structured data

- Home page: the business, with only the contact details that the footer shows.
- Pages with a trail: the breadcrumbs.
- Stones: name, ID, photographs, description and the stated facts.

**No price, offer or availability is marked up.** An offer states an amount that a buyer can accept, but here the seller answers each request with a quotation. Google shows its product results only for pages with an offer, a rating or a review, so its tests will say that a stone is not eligible for them. That is expected, and ordinary results are not affected. Prices are also left out of titles, descriptions and sharing pictures. Ratings, delivery and return terms are never marked up.

## Icons and pictures

`src/app/favicon.ico`, `icon.png` and `apple-icon.png` show a plain "V", and `public/share.png` (1200 by 630) the name. They stand in until a logo is approved; then replace the files under the same names. The header already shows a provisional logo (`LOGO.md`), but icons and previews are kept by browsers and other sites for a long time, so they wait for the decision.

## Decisions for the owner

- **Preferred address.** The code uses `https://vithanagems.com`, without `www`. At the host it is the other way round today: `vithanagems.com` redirects to `www`, which contradicts every canonical address. Confirm the preferred one, then correct it as in `RELEASE.md`, "Domain".
- **Prices in search results.** To show them, the listed price must be one that a buyer can accept as it stands.

## After launch

Nothing here has been done. The owner signs in to their own accounts.

1. `https://vithanagems.com` answers without an `X-Robots-Tag` header: `curl -sI https://vithanagems.com`. If it says "noindex", the host does not pass on the public address and **the whole site would stay out of search**.
2. A preview address does send `X-Robots-Tag: noindex, nofollow`.
3. `/robots.txt` and `/sitemap.xml` open, and the sitemap lists the real stones and no demo stones.
4. `http://` and, once confirmed, `www` lead to the preferred address in one step.
5. Google Search Console: verify the domain, submit the sitemap, then inspect the home page, a category, an available stone and a sold one. The canonical address Google chose should be ours.
6. Bing Webmaster Tools: the same.
7. Rich Results Test: breadcrumbs are valid. The note about products is explained above.
8. Send a stone's link in WhatsApp and Facebook: name, description and photograph appear. Facebook's Sharing Debugger refreshes an old preview.
9. After two weeks, read the indexing report. "Excluded by noindex" is right for filters, wishlist and comparison only.
