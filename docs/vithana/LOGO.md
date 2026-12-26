# The logo

**Approved by the owner on 2026-12-26: proposal 1, "The Setting".** The pages, the browser icons and the sharing picture show it. Proposals 2 and 3 are kept as a record and are not used.

![The three proposals side by side, on white and on navy, also in the size of a page header and of a browser tab](logos/overview.png)

| | Idea | Strong points | Weak points |
| --- | --- | --- | --- |
| **1. The Setting** (approved) | The V of the name holds a gold stone between its arms, as a ring holds a gem | The name and the mark are one, so it is no wider than the name alone and fits the smallest phones. The V works by itself as an icon. It keeps the lettering the site already has | The stone is tiny when the whole name is shown small. There the V alone reads better |
| **2. The Cut** | A step-cut stone from the front. Its lower facets form a gold V | Says "gemstones" at once. Looks good engraved or stamped | Thin lines fade below about 24 pixels. Gem outlines are common in this trade |
| **3. The Star** | A star sapphire, the rounded stone with six rays that Sri Lanka is known for | Tells of the origin. The strongest shape from far away | Needs two lines and more height, so the header would grow. A star alone does not say "Vithana" |

**Why the first one was recommended:** it is the most the brand's own, because it only works with the V of Vithana. It also needs no change to the pages.

## Files

Each proposal has a horizontal version with the name and a symbol. `navy` is for white surfaces, `white` for navy ones. All are SVG, so they stay sharp at any size, and the letters are outlines, so no font is needed.

| Proposal | Horizontal | Symbol |
| --- | --- | --- |
| 1 | [navy](logos/1-setting-horizontal-navy.svg), [white](logos/1-setting-horizontal-white.svg) | [navy](logos/1-setting-symbol-navy.svg), [white](logos/1-setting-symbol-white.svg) |
| 2 | [navy](logos/2-cut-horizontal-navy.svg), [white](logos/2-cut-horizontal-white.svg) | [navy](logos/2-cut-symbol-navy.svg), [white](logos/2-cut-symbol-white.svg) |
| 3 | [navy](logos/3-star-horizontal-navy.svg), [white](logos/3-star-horizontal-white.svg) | [navy](logos/3-star-symbol-navy.svg), [white](logos/3-star-symbol-white.svg) |

The white versions cannot be seen on a white page. Look at them in the picture above.

## Rights

All three were drawn for this project and copy no other mark on purpose. The letters start from Cormorant Garamond, whose licence (SIL Open Font License, in `src/fonts`) allows logos. **Nobody has searched for similar trademarks.** Do that before the site goes live, and before printing or registering anything.

## Where it is used

| Place | File | Version |
| --- | --- | --- |
| Header, footer and sign-in page | `src/components/site/logo-drawing.tsx` | Horizontal, white, on navy |
| Browser tab | `src/app/favicon.ico` (48, 32 and 16 pixels) | Symbol, white, on navy, with less margin |
| Bookmarks and phone home screens | `src/app/icon.png` (192), `src/app/apple-icon.png` (180) | Symbol, white, on navy |
| Link previews | `public/share.png` (1200 by 630) | Horizontal, white, on navy, above "Gemstones from Sri Lanka" |

`tests/unit/pictures.test.ts` compares each of them with the files above.

**To change the logo later,** replace the SVG files, copy the outlines of the horizontal white one into `logo-drawing.tsx`, and draw the four pictures again under the same names. Browsers and other sites keep icons and previews for a long time, so visitors may see the old ones for weeks.
