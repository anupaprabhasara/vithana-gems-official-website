Vithana Gems | Part 19 of 26 | Set up SEO and link sharing

Read the local instructions, docs/vithana/BRIEF.md and docs/vithana/PROGRESS.md. Inspect the existing code and Git changes. Implement this part directly in the same full-stack Next.js project. Preserve prior features and unrelated edits. Resolve missing local prerequisites first. Keep secrets private and demo data isolated.

Implement technical SEO and sharing metadata for the public production origin https://vithanagems.com. Use owner-editable page titles, descriptions and sharing images with sensible fallbacks. Produce absolute canonical links, Open Graph previews, a favicon from approved branding or a neutral wordmark, breadcrumbs and accessible image descriptions. Confirm the preferred domain with the owner before activating redirects. Keep non-production previews out of public search.

Generate the sitemap and robots policy from actual published routes and update them on publication, archive or slug changes. Keep sold product pages accessible with accurate availability. Use one canonical product URL regardless of selected currency. Control indexing of arbitrary filter combinations. Exclude admin, sign-in, preview, private resources, form success states, wishlist and comparison from search indexing. Use real authorisation for private data regardless of crawler rules.

Add valid structured data for the organisation, breadcrumbs and product information only when supported by visible content and current search guidelines. Reflect the actual quotation model. Do not claim online checkout, invent stock, publish fake reviews or include unsupported merchant, return or delivery information. If an amount cannot truthfully be marked up, omit the pricing markup. A hidden sold price must be absent from HTML, client payloads, structured data, page descriptions, sharing images and cached output.

Build tests to inspect raw server responses for all page types, price modes and statuses. Check canonical consistency, escaped JSON, image URLs, redirects with no loops, valid public links, proper 404s and sitemap exclusions. Add a post-launch verification checklist for search tools without enrolling accounts or submitting the domain on the owner’s behalf.

Run relevant tests and the project checks. Fix regressions. Record changed paths, commands, actual results and pending external checks in docs/vithana/PROGRESS.md. Report the outcome and stop here. Do not push to Git, deploy the site or change production services.
