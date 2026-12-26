# Content the owner must supply or approve

Nothing here is invented on the site. A page stays closed, and no link leads to it, until its text is published at `/admin/content`. That page also lists the essential items still missing. How to edit is in `CONTENT-EDITING.md`.

State on 2026-12-25, from the code: nothing below has been supplied in the project files. What is saved in the online database was not checked.

| Page | Field | What is needed | From | State |
| --- | --- | --- | --- | --- |
| All | Logo | A search for similar trademarks before the launch | Owner | Approved on 2026-12-26: "The Setting" (`LOGO.md`). No search yet |
| Home | Photograph, headline, opening text, story | One square, sharp photograph with true colours, and approved words | Owner | Short standard text is public; a stone stands in for the photograph, and without stones a line drawing |
| `/about` | Text and photographs | Approved brand story, with only facts that can be shown to be true | Owner | Closed, no draft |
| `/contact`, footer | Email, phone, WhatsApp, address, opening hours, social links | Public contact details, each checked | Owner | None shown; the form works |
| `/buying-guide` | Text | Check the suggested draft | Owner | Closed, suggested draft |
| `/authenticity` | Text | Check the suggested draft | Owner | Closed, suggested draft |
| `/faq` | Questions | Check the suggested draft; add questions that buyers really ask | Owner | Closed, suggested draft |
| `/testimonials` | Quotes | Real feedback, with proof and permission. Optional | Owner and buyers | Closed, no draft |
| `/shipping-returns` | Text | Countries served, carriers, insurance, costs, customs, times, inspection and return terms | Owner | Closed, no draft |
| `/privacy` | Text | Who is responsible and how to reach them, how long requests are kept (the same period as in Settings), how to ask for removal, who else sees them, where data is hosted, visitors' rights | Owner, with legal advice | Closed. The suggested draft covers only what the site itself does |
| `/terms` | Text | Name and form of the business, how a sale is agreed, payment, liability, governing law | Owner, with legal advice | Closed, no draft |
| Gem pages | Photographs | Photographs of the real stones, and the right to publish them | Owner, photographer | No real stones yet |
| Gem pages | Reports | Copies that the laboratory allows to be published, with private details covered | Owner | None |

The suggested drafts are in `src/lib/starting-pages.ts`. They open in the editor only where no draft was saved before. The editor and the preview mark them as suggestions, and the list of missing items goes on naming a page whose text is still the suggestion.

## Sources for the gemstone facts in the drafts

Read as search extracts on 2026-12-25, not page by page. The owner should confirm each statement against the source before publishing.

| Statement | Source |
| --- | --- |
| One carat is 0.2 grams | [GIA, 4Cs Carat Weight](https://www.gia.edu/gia-about/4cs-carat) |
| Density makes equal weights differ in size; sapphire beside diamond | [GIA, Sapphire vs. Diamond](https://4cs.gia.edu/en-us/blog/sapphire-vs-diamond/) |
| Depth and proportions change how large a stone looks | [GIA, Nine Things About Diamond Carat Weight](https://4cs.gia.edu/en-us/blog/nine-things-about-diamond-carat-weight-you-need-to-know/) (written about diamonds) |
| Colour is the most important quality factor of sapphire; inclusions are common; those that threaten durability lower the value | [GIA, Sapphire Buyer's Guide](https://www.gia.edu/sapphire/buyers-guide), [Sapphire Quality Factors](https://www.gia.edu/sapphire-quality-factor) |
| Cut, outline and the return of light | [GIA, Colored Gemstone Value Factors](https://www.gia.edu/gia-news-research/value-factors-design-cut-quality-colored-gemstone-value-factors) |
| Heating is a common, accepted treatment of sapphire and affects value | [GIA, Sapphire Buyer's Guide](https://www.gia.edu/sapphire/buyers-guide), [An Introduction to Gem Treatments](https://my.gia.edu/gem-treatment) |
| The light source can change the colour seen. The sources describe colour-change stones, where this is strong | [GIA, Alexandrite Description](https://www.gia.edu/alexandrite-description) |
| Reports list detectable treatments; origin is an opinion and only in some reports; numbers can be checked online | [GIA, Colored Stone Reports](https://www.gia.edu/gem-lab-service/colored-stone-analysis-report-service), [How to Read an Identification and Origin Report](https://www.gia.edu/doc/How_to_Read_a_GIA_Identification_and_Origin_Report.pdf) |

Statements about the site (prices, currencies, reservations, requests, stored data) follow the code and the brief. Check them again if those change.
