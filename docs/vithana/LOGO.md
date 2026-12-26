# Three logo proposals

**Approved by the owner: not yet.** Until then the site uses proposal 1, marked as provisional.

![The three proposals side by side, on white and on navy, also in the size of a page header and of a browser tab](logos/overview.png)

| | Idea | Strong points | Weak points |
| --- | --- | --- | --- |
| **1. The Setting** (recommended) | The V of the name holds a gold stone between its arms, as a ring holds a gem | The name and the mark are one, so it is no wider than the name alone and fits the smallest phones. The V works by itself as an icon. It keeps the lettering the site already has | The stone is tiny when the whole name is shown small. There the V alone reads better |
| **2. The Cut** | A step-cut stone from the front. Its lower facets form a gold V | Says "gemstones" at once. Looks good engraved or stamped | Thin lines fade below about 24 pixels. Gem outlines are common in this trade |
| **3. The Star** | A star sapphire, the rounded stone with six rays that Sri Lanka is known for | Tells of the origin. The strongest shape from far away | Needs two lines and more height, so the header would grow. A star alone does not say "Vithana" |

**Why the first one:** it is the most the brand's own, because it only works with the V of Vithana. It also needs no change to the pages.

## Files

Each proposal has a horizontal version with the name and a symbol. `navy` is for white surfaces, `white` for navy ones. All are SVG, so they stay sharp at any size, and the letters are outlines, so no font is needed.

| Proposal | Horizontal | Symbol |
| --- | --- | --- |
| 1 | [navy](logos/1-setting-horizontal-navy.svg), [white](logos/1-setting-horizontal-white.svg) | [navy](logos/1-setting-symbol-navy.svg), [white](logos/1-setting-symbol-white.svg) |
| 2 | [navy](logos/2-cut-horizontal-navy.svg), [white](logos/2-cut-horizontal-white.svg) | [navy](logos/2-cut-symbol-navy.svg), [white](logos/2-cut-symbol-white.svg) |
| 3 | [navy](logos/3-star-horizontal-navy.svg), [white](logos/3-star-horizontal-white.svg) | [navy](logos/3-star-symbol-navy.svg), [white](logos/3-star-symbol-white.svg) |

The white versions cannot be seen on a white page. Look at them in the picture above.

## Rights

All three were drawn for this project and copy no other mark on purpose. The letters start from Cormorant Garamond, whose licence (SIL Open Font License, in `src/fonts`) allows logos. **Nobody has searched for similar trademarks.** Do that before printing or registering anything.

## After the decision

1. The owner writes down which proposal is approved, and when, in `INTAKE.md` (their private copy) and here.
2. `src/components/site/logo-drawing.tsx` is the only place that draws the logo. For another proposal, copy the outlines from its horizontal white file and set the widths. `tests/unit/pictures.test.ts` checks that the site and the file agree.
3. Replace the browser icons and the sharing picture. They still show the plain V and the name; `SEO.md` lists them.
4. Remove the word "provisional" from the component, `BRIEF.md` and `PROGRESS.md`.
