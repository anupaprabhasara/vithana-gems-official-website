import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import type { Page } from "@playwright/test";
import { signIn } from "./sign-in";
import { ready } from "./storefront";
import { expect, test } from "./test";

// Layout, focus and accessibility of every kind of page, against the production
// build. Read-only: it changes no stone, text or setting.

const axe = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");

const storefront = [
  "/",
  "/gems",
  "/gems?colour=blue&minPrice=100&currency=USD",
  "/gems?q=nothing-has-this-name",
  "/gems/demo-blue-sapphire?request=quotation",
  "/gems/demo-sold",
  "/wishlist",
  "/compare",
  "/contact",
  "/no-such-page",
];
const admin = [
  "/admin",
  "/admin/gems",
  "/admin/gems/new",
  "/admin/categories",
  "/admin/enquiries",
  "/admin/reports",
  "/admin/media",
  "/admin/imports",
  "/admin/content",
  "/admin/content/home",
  "/admin/content/home/preview",
  "/admin/privacy",
  "/admin/settings",
];
/** Phones, a phone held sideways, tablets and desktops. 640 is 1280 at a zoom of 200%. */
const sizes = [
  [320, 640],
  [360, 740],
  [375, 667],
  [390, 844],
  [430, 932],
  [640, 360],
  [768, 1024],
  [844, 390],
  [1024, 768],
  [1280, 800],
  [1440, 900],
  [1920, 1080],
] as const;

type Violation = { id: string; nodes: { html: string }[] };

/** WCAG 2.2 A and AA, as far as a program can judge it. */
async function violations(page: Page): Promise<string[]> {
  await page.evaluate(axe);
  const found = await page.evaluate<Violation[]>(
    `axe.run({ runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] }).then((result) => result.violations)`,
  );
  return found.map(({ id, nodes }) => `${id}: ${nodes[0].html}`);
}

/** Controls lower or narrower than 44 pixels. Tick boxes count with their label. */
const smallControls = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("a[href], button, input, select, textarea, summary")]
      .filter((item) => item.checkVisibility() && !item.closest("[aria-hidden=true], .sr-only"))
      // A link that covers its whole card is larger than its words.
      .filter((item) => getComputedStyle(item, "::after").position !== "absolute")
      .filter((item) => {
        const { width, height } = (item.closest("label") ?? item).getBoundingClientRect();
        return height > 0 && (height < 43.5 || width < 43.5);
      })
      .map((item) => item.outerHTML.slice(0, 120)),
  );

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** The page is read by its main heading, so nothing is judged while it loads. */
async function open(page: Page, address: string) {
  await page.goto(address);
  await expect(page.getByRole("main").getByRole("heading").first()).toBeVisible();
  await expect(page.getByText(/^Loading (gem|comparison)|…$/)).toHaveCount(0);
}

for (const [area, addresses] of [["storefront", storefront], ["admin", admin]] as const) {
  for (const address of addresses) {
    test(`${area} page fits every screen and passes axe: ${address}`, async ({ page, context }) => {
      if (area === "admin") await signIn(context);
      await open(page, address);
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height });
        expect(await overflow(page), `${width} wide`).toBeLessThanOrEqual(0);
        expect(await smallControls(page), `${width} wide`).toEqual([]);
        if ([320, 1440].includes(width)) expect(await violations(page), `${width} wide`).toEqual([]);
      }
    });
  }
}

/** Pages that show names and words the owner writes, which can be of any length. */
const written = [
  ["/", "h3, h3 a"],
  ["/gems", "h2 a, h3 a, dd"],
  ["/gems/demo-blue-sapphire", "h1, dd, figcaption, li[aria-current=page]"],
  ["/admin", "ul a"],
  ["/admin/gems", "ul[aria-label=Gems] a"],
  ["/admin/categories", "h2, h3"],
] as const;
for (const [address, names] of written) {
  test(`a very long word does not widen the page: ${address}`, async ({ page, context }) => {
    await signIn(context);
    await page.setViewportSize({ width: 320, height: 640 });
    await open(page, address);
    const changed = await page.evaluate((names) => {
      let count = 0;
      for (const text of document.querySelectorAll(`main :is(${names})`)) {
        const words = [...text.childNodes].find((node) => node instanceof Text && node.data.trim());
        if (!words) continue;
        words.textContent = "Pneumonoultramicroscopicsilicovolcanoconiosis";
        count += 1;
      }
      return count;
    }, names);
    expect(changed).toBeGreaterThan(0);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });
}

test.describe("with a keyboard", () => {
  test.skip(({ isMobile }) => isMobile, "Safari does not tab to links by default");

  /** Tabs through the page and names each control of which nothing can be seen. */
  async function coveredControls(page: Page) {
    const covered: string[] = [];
    for (let step = 0; step < 90; step++) {
      await page.keyboard.press("Tab");
      const name = await page.evaluate(() => {
        const item = document.activeElement;
        if (!item || item === document.body) return "end";
        const box = item.getBoundingClientRect();
        const label = item.closest("label");
        const seen = [0.1, 0.5, 0.9].some((x) =>
          [0.1, 0.5, 0.9].some((y) => {
            const top = document.elementFromPoint(box.left + box.width * x, box.top + box.height * y);
            return top !== null && (item.contains(top) || label?.contains(top));
          }),
        );
        return seen ? null : item.outerHTML.slice(0, 120);
      });
      if (name === "end") break;
      if (name) covered.push(name);
    }
    return covered;
  }

  test("the buttons that stay on screen never cover the focus", async ({ page, context }) => {
    test.slow();
    await signIn(context);
    await page.setViewportSize({ width: 1280, height: 600 });
    await open(page, "/gems?colour=blue&type=sapphire");
    expect(await coveredControls(page)).toEqual([]);

    await page.goto("/admin/gems?q=VG-001");
    await page.getByRole("link", { name: "Demo Blue Sapphire" }).click();
    await expect(page.getByRole("textbox", { name: /^Description/ })).toBeVisible();
    expect(await coveredControls(page)).toEqual([]);
  });
});

test("the menu holds the page still and gives it back", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await open(page, "/gems");
  await ready(page);
  await page.evaluate(() => window.scrollTo(0, 900));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(900);
  const button = page.getByRole("button", { name: "Menu", exact: true });
  // Not a pointer click, before which Playwright scrolls by itself.
  await button.evaluate((element: HTMLElement) => element.click());
  await expect(page.getByRole("dialog", { name: "Menu" })).toBeVisible();
  // Nothing behind the menu can be reached.
  const behind = page.locator("main a").first();
  await behind.evaluate((element: HTMLElement) => element.focus());
  await expect(behind).not.toBeFocused();
  await expect(page.locator("html")).toHaveCSS("overflow-y", "hidden");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Menu" })).toHaveCount(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(900);
  await expect(button).toBeFocused();
});

test("small screens choose the order from one button", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await open(page, "/gems");
  await ready(page);
  const sort = page.getByRole("navigation", { name: "Sort by" });
  const button = sort.locator("summary");
  const first = sort.getByRole("link", { name: "Price, low to high" });
  await expect(first).toBeHidden();
  await button.click();
  await expect(first).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(first).toBeHidden();
  await button.click();
  await first.click();
  await expect(page).toHaveURL("/gems?sort=price-asc");
  await expect(button).toContainText("Price, low to high");
  await expect(first).toBeHidden();
  await expect(button).toBeFocused();
  // Two filters and the first stone still fit one screen.
  const photograph = page.getByRole("article").first().getByRole("img");
  expect((await photograph.boundingBox())!.y).toBeLessThan(667);
});

test("a slow answer is announced where it was asked for", async ({ page, isMobile }) => {
  await open(page, "/gems");
  await ready(page);
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(/[?&]sort=price-asc/, async (route) => {
    await held;
    await route.continue();
  });
  const sort = page.getByRole("navigation", { name: "Sort by" });
  if (isMobile) await sort.locator("summary").click();
  await sort.getByRole("link", { name: "Price, low to high" }).click();
  await expect(page.locator("[data-pending]").first()).toBeAttached();
  release();
  await expect(page).toHaveURL("/gems?sort=price-asc");
  await expect(page.locator("[data-pending]")).toHaveCount(0);
});

test("nothing moves by itself while a stone's page loads", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "Only Chromium measures layout shifts");
  await page.addInitScript(() => {
    const state = window as unknown as { shift: number };
    state.shift = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        state.shift += (entry as PerformanceEntry & { value: number }).value;
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
  for (const address of ["/", "/gems", "/gems/demo-blue-sapphire"]) {
    await page.goto(address, { waitUntil: "networkidle" });
    expect(
      await page.evaluate(() => (window as unknown as { shift: number }).shift),
      address,
    ).toBeLessThan(0.02);
  }
});

test("text is as wide before its font arrives as after", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "The stand-ins were measured in Chromium");
  await open(page, "/gems");
  const widths = await page.evaluate(async () => {
    // Computers without these fonts show their own instead.
    const known = (name: string) =>
      new FontFace("known", `local("${name}")`).load().then(() => true, () => false);
    if (!(await known("Arial")) || !(await known("Times New Roman"))) return null;
    const styles = getComputedStyle(document.documentElement);
    const text = "Send us a general question here. To ask about the price of a stone, open its page.";
    const pencil = document.createElement("canvas").getContext("2d")!;
    const width = (font: string, weight: number) => {
      pencil.font = `${weight} 100px ${font}`;
      return pencil.measureText(text).width;
    };
    const found: number[] = [];
    for (const [name, weights] of [["--font-source-sans", [400, 600]], ["--font-cormorant", [500, 600]]] as const) {
      const [real, standIn] = styles.getPropertyValue(name).split(",");
      for (const weight of weights) {
        await document.fonts.load(`${weight} 100px ${real}`);
        await document.fonts.load(`${weight} 100px ${standIn}`);
        found.push(width(standIn, weight) / width(real, weight));
      }
    }
    return found;
  });
  test.skip(widths === null, "Arial or Times New Roman is not installed");
  for (const ratio of widths!) expect(Math.abs(ratio - 1)).toBeLessThan(0.02);
});

test("no motion for visitors who ask for none", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "/gems");
  const moving = await page.evaluate(
    () =>
      [...document.querySelectorAll("body *")].filter((item) => {
        const { transitionDuration, animationName, transitionProperty } = getComputedStyle(item);
        return (
          animationName !== "none" ||
          (transitionProperty !== "none" && !/^0s(, 0s)*$/.test(transitionDuration))
        );
      }).length,
  );
  expect(moving).toBe(0);
});
