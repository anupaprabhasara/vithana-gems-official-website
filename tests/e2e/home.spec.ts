import type { Page } from "@playwright/test";
import { choose } from "./storefront";
import { expect, test } from "./test";

// Runs against the production build with the 32 demo stones. Read-only.

const section = (page: Page, name: string) => page.getByRole("region", { name });

test("every link on the home page works", async ({ page, request }) => {
  await page.goto("/");
  const links = await page.locator("a[href^='/']").evaluateAll((all) =>
    all.map((link) => link.getAttribute("href")!),
  );
  const addresses = new Set(links);
  expect(addresses.size).toBeGreaterThan(12);
  for (const address of addresses) {
    expect((await request.get(address)).status(), address).toBe(200);
  }
});

test("a category leads to its own stones and back to all", async ({ page, isMobile }) => {
  await page.goto("/");
  const row = section(page, "Explore by category").getByRole("link", { name: /^Demo Garnets/ });
  const count = Number(/(\d+) gemstones/.exec((await row.textContent())!)![1]);
  await row.click();
  await expect(page).toHaveURL("/gems?category=demo-garnets");
  await expect(page.getByRole("article")).toHaveCount(count);
  const categories = page.getByRole("navigation", { name: "Categories" });
  await expect(categories.locator("[aria-current]")).toHaveText("Demo Garnets");
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toHaveText("Demo Garnets");

  // The category stays when the order and the currency change.
  if (isMobile) await page.getByText("Sort: Newest").click();
  await page.getByRole("link", { name: "Price, low to high" }).click();
  await expect(page).toHaveURL("/gems?category=demo-garnets&sort=price-asc");
  await choose(page, "LKR");
  await expect(page.getByRole("article")).toHaveCount(count);
  await expect(page).toHaveURL("/gems?category=demo-garnets&sort=price-asc");
  await categories.getByRole("link", { name: "All" }).click();
  await expect(page.getByRole("article")).toHaveCount(24);
  await expect(title).toHaveText("Gemstones");
});

test("an unknown category offers a way on", async ({ page }) => {
  await page.goto("/gems?category=no-such-category");
  await expect(page.getByText("Nothing is listed in this category")).toBeVisible();
  await page.getByRole("link", { name: "Show all gemstones" }).click();
  await expect(page).toHaveURL("/gems");
  await expect(page.getByRole("article")).toHaveCount(24);
});

test("stones on the home page are available, shown once and follow the currency", async ({
  page,
}) => {
  await page.goto("/");
  const main = page.getByRole("main");
  await expect(main.getByText(/^Shown here:/)).toBeVisible();
  const text = (await main.innerText()).match(/VG-\d+/g)!;
  expect(new Set(text).size).toBe(text.length);
  await expect(section(page, "Featured gemstones").getByRole("article")).toHaveCount(3);
  await expect(section(page, "Newest arrivals").getByRole("listitem")).toHaveCount(4);
  await expect(main.getByText(/^USD /).first()).toBeVisible();
  await choose(page, "LKR");
  await expect(main.getByText(/^USD /)).toHaveCount(0);
  await expect(main.getByText(/^LKR /)).toHaveCount(text.length);

  await section(page, "Newest arrivals").getByRole("link").first().click();
  await expect(page.getByRole("region", { name: "The stone" })).toBeVisible();
});

test("the header stays within reach", async ({ page, isMobile }) => {
  await page.goto("/");
  await expect(section(page, "Before you buy")).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 1500));
  const header = page.getByRole("banner");
  if (isMobile) {
    await expect(header.getByRole("button", { name: "Menu" })).toBeInViewport({ ratio: 1 });
    return;
  }
  const links = header.getByRole("navigation", { name: "Main" });
  await expect(links).toBeInViewport({ ratio: 1 });
  const home = header.getByRole("link", { name: "Vithana Gems" });
  await expect(home).not.toBeInViewport();
  // The keyboard brings the whole header back.
  await links.getByRole("link").first().focus();
  await page.keyboard.press("Shift+Tab");
  await expect(home).toBeInViewport({ ratio: 1 });
});

for (const width of [320, 390, 768, 1024, 1440]) {
  test(`the home page fits ${width} pixels`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");
    // The headline and the way in are visible without scrolling.
    await expect(page.getByRole("heading", { level: 1 })).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("link", { name: "Explore gemstones" })).toBeInViewport({ ratio: 1 });
    const { overflow, words, photo } = await page.evaluate(() => {
      const box = (element: Element) => element.getBoundingClientRect().toJSON() as DOMRect;
      return {
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        words: box(document.querySelector("main h1")!.parentElement!),
        photo: box(document.querySelector("main img")!),
      };
    });
    expect(overflow).toBe(0);
    expect(photo.width).toBeCloseTo(photo.height, 0);
    // Side by side on wide screens, one above the other on phones.
    if (width >= 768) expect(photo.left).toBeGreaterThanOrEqual(words.right - 1);
    else expect(photo.top).toBeGreaterThanOrEqual(words.bottom - 1);
  });
}
