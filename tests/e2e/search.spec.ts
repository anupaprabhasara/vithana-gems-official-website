import type { Page } from "@playwright/test";
import { choose, ready } from "./storefront";
import { expect, test } from "./test";

// Runs against the production build with the 32 demo stones. Read-only.

const cards = (page: Page) => page.getByRole("article").filter({ visible: true });
const active = (page: Page) =>
  page.getByRole("list", { name: "Active filters" }).filter({ visible: true });

/** The panel beside the results, or the drawer once it is open. */
async function openFilters(page: Page, isMobile: boolean) {
  await ready(page);
  if (!isMobile) return page.getByRole("complementary", { name: "Filters" });
  await page.getByRole("button", { name: /^Filters/ }).click();
  return page.getByRole("dialog", { name: "Filters" });
}
const group = (title: string) => (panel: ReturnType<Page["locator"]>) =>
  panel.locator("summary").filter({ hasText: title });

test("a search from the header finds stones and stays in the box", async ({ page, isMobile }) => {
  await page.goto("/");
  await ready(page);
  const open = async () => {
    if (isMobile) await page.getByRole("button", { name: "Menu", exact: true }).click();
    return page.getByRole("searchbox", { name: "Search gemstones" }).filter({ visible: true });
  };
  let box = await open();
  await box.fill("blue sapphires");
  await box.press("Enter");
  await expect(page).toHaveURL(/\/gems\?q=blue(\+|%20)sapphires$/);
  // "Sapphires" is in the category only.
  await expect(cards(page).first()).toContainText(/blue/i);
  await expect(active(page)).toContainText("Search: blue sapphires");
  await expect(
    page.getByRole("navigation", { name: "Sort by" }).locator("[aria-current]"),
  ).toHaveText("Best match");

  await page.reload();
  await ready(page);
  box = await open();
  await expect(box).toHaveValue("blue sapphires");
  await box.fill("vg-001");
  await box.press("Enter");
  await expect(page.getByText("Showing 1 to 1 of 1")).toBeVisible();
  await expect(cards(page)).toContainText("VG-001");
  await page.goBack();
  await expect(active(page)).toContainText("Search: blue sapphires");
  box = await open();
  await expect(box).toHaveValue("blue sapphires");
});

test("filters combine, show in the address and go one by one", async ({ page, isMobile }) => {
  await page.goto("/gems");
  let panel = await openFilters(page, isMobile);
  await group("Colour")(panel).click();
  await panel.getByRole("checkbox", { name: "Blue (4)", exact: true }).check();
  await panel.getByRole("checkbox", { name: "Pink (2)", exact: true }).check();
  await panel.getByRole("textbox", { name: "Weight in carats, from" }).fill("1.5");
  await panel.getByRole("button", { name: "Apply" }).click();
  await expect(page).toHaveURL("/gems?colour=blue&colour=pink&minCarat=1.50");
  await expect(cards(page)).toHaveCount(5);
  await expect(active(page).getByRole("listitem")).toHaveText([
    /From 1.50 ct/,
    /Colour: Blue/,
    /Colour: Pink/,
  ]);

  // The same address elsewhere shows the same choices.
  await page.reload();
  panel = await openFilters(page, isMobile);
  await expect(panel.getByRole("checkbox", { name: /^Pink/ })).toBeChecked();
  await expect(panel.getByRole("textbox", { name: "Weight in carats, from" })).toHaveValue("1.50");
  if (isMobile) await page.keyboard.press("Escape");

  await page.getByRole("link", { name: "Remove filter: Colour: Pink" }).click();
  await expect(page).toHaveURL("/gems?colour=blue&minCarat=1.50");
  await expect(cards(page)).toHaveCount(4);
  await page.goBack();
  await expect(cards(page)).toHaveCount(5);
  panel = await openFilters(page, isMobile);
  await expect(panel.getByRole("checkbox", { name: /^Pink/ })).toBeChecked();
  if (isMobile) await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Clear all" }).click();
  await expect(page).toHaveURL("/gems");
  await expect(cards(page)).toHaveCount(24);
  await expect(active(page)).toHaveCount(0);
});

test("amounts that make no sense are not sent", async ({ page, isMobile }) => {
  await page.goto("/gems");
  const panel = await openFilters(page, isMobile);
  const from = panel.getByRole("textbox", { name: "Price in USD, from" });
  await from.fill("cheap");
  await panel.getByRole("button", { name: "Apply" }).click();
  await expect(from).toBeFocused();
  await expect(page).toHaveURL("/gems");
  await from.fill("1,000");
  await panel.getByRole("textbox", { name: "Price in USD, to" }).fill("600");
  await panel.getByRole("button", { name: "Apply" }).click();
  await expect(page).toHaveURL("/gems?minPrice=600&maxPrice=1000&currency=USD");
  await expect(cards(page)).toHaveCount(5);
});

test("nothing found leads to the filter in the way", async ({ page }) => {
  await page.goto("/gems?colour=blue&type=garnet&stock=available");
  await expect(page.getByText("No gemstones match")).toBeVisible();
  await page.getByRole("link", { name: /^Remove “/ }).click();
  await expect(cards(page).first()).toBeVisible();
  await page.goto("/gems?q=%2A%2A%2A");
  await page.getByRole("link", { name: "Show all gemstones" }).click();
  await expect(cards(page)).toHaveCount(24);
});

test("pages lead on and back in every order", async ({ page }) => {
  for (const sort of ["price-desc", "carat-asc"]) {
    await page.goto(`/gems?sort=${sort}`);
    const first = await cards(page).first().innerText();
    await page.getByRole("link", { name: "Next" }).click();
    await expect(page.getByText("Showing 25 to 30 of 30")).toBeVisible();
    await expect(page.getByRole("link", { name: "Next" })).toHaveCount(0);
    await page.getByRole("link", { name: "Previous" }).click();
    await expect(page.getByText("Showing 1 to 24 of 30")).toBeVisible();
    await expect(cards(page).first()).toHaveText(first, { useInnerText: true });
  }
});

test("filter, open a stone, go back and change the currency", async ({ page, isMobile }) => {
  await page.goto("/gems");
  let panel = await openFilters(page, isMobile);
  await panel.getByRole("textbox", { name: "Price in USD, to" }).fill("300");
  await group("Shape")(panel).click();
  await panel.getByRole("checkbox", { name: /^Round/ }).check();
  await panel.getByRole("button", { name: "Apply" }).click();
  if (isMobile) await expect(panel).toBeHidden();
  const address = "/gems?shape=round&maxPrice=300&currency=USD";
  await expect(page).toHaveURL(address);
  await expect(cards(page)).toHaveCount(3);

  const last = cards(page).last();
  await last.scrollIntoViewIfNeeded();
  const place = await page.evaluate(() => window.scrollY);
  await last.getByRole("link").click();
  await expect(page.getByRole("region", { name: "The stone" })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(address);
  await expect(cards(page)).toHaveCount(3);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(place);

  await choose(page, "LKR");
  // The limit was in dollars. The shape stays.
  await expect(page).toHaveURL("/gems?shape=round&currency=LKR");
  await expect(page.getByText("Your price limits were cleared")).toBeVisible();
  await expect(cards(page).first()).toContainText("LKR");
  expect(await cards(page).count()).toBeGreaterThan(3);
  panel = await openFilters(page, isMobile);
  await expect(panel.getByRole("textbox", { name: "Price in LKR, to" })).toHaveValue("");
  await expect(panel.getByRole("checkbox", { name: /^Round/ })).toBeChecked();
});

test("an address in one currency is followed everywhere afterwards", async ({ page }) => {
  await page.goto("/gems?maxPrice=300&currency=USD");
  await cards(page).first().getByRole("link").click();
  await expect(page.getByRole("region", { name: "The stone" })).toBeVisible();
  await choose(page, "LKR");
  await page.goBack();
  // The address wins: its limit is in dollars.
  await expect(cards(page).first()).toContainText("USD");
  await cards(page).first().getByRole("link").click();
  await expect(page.getByRole("region", { name: "The stone" })).toBeVisible();
  await expect(page.getByText(/^USD /).filter({ visible: true }).first()).toBeVisible();
});

test("the drawer holds the focus and forgets what was not applied", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Wide screens show the filters beside the results.");
  await page.goto("/gems");
  await ready(page);
  await page.evaluate(() => window.scrollTo(0, 300));
  const place = await page.evaluate(() => window.scrollY);
  const button = page.getByRole("button", { name: "Filters" });
  await button.evaluate((element: HTMLElement) => element.click());
  const drawer = page.getByRole("dialog", { name: "Filters" });
  await expect(drawer).toBeVisible();
  await group("Colour")(drawer).click();
  await drawer.getByRole("checkbox", { name: /^Pink/ }).check();

  // Forwards past the last control, and backwards past the first.
  await drawer.getByRole("link", { name: "Reset" }).focus();
  await page.keyboard.press("Tab");
  await expect(drawer.getByRole("button", { name: "Close filters" })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(drawer.getByRole("link", { name: "Reset" })).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(button).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBe(place);
  await button.evaluate((element: HTMLElement) => element.click());
  await expect(drawer.getByRole("checkbox", { name: /^Pink/ })).not.toBeChecked();

  await drawer.getByRole("checkbox", { name: /^Pink/ }).check();
  await drawer.getByRole("link", { name: "Reset" }).click();
  await expect(drawer).toBeHidden();
  await expect(page).toHaveURL("/gems");
});

test("the filters work without a script", async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    baseURL,
    javaScriptEnabled: false,
    viewport: { width: 1280, height: 900 },
  });
  const page = await context.newPage();
  await page.goto("/gems?colour=blue&minPrice=700");
  const html = await page.content();
  expect(html).toContain("VG-001");
  expect(html).not.toContain("VG-010");
  await context.close();
});

for (const width of [320, 768, 1024, 1440]) {
  test(`search results fit ${width} pixels`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const words = "a".repeat(100);
    for (const address of [
      "/gems?q=demo&colour=blue&colour=pink&type=sapphire&minPrice=5&maxPrice=5000&report=yes",
      `/gems?q=${words}`,
    ]) {
      await page.goto(address);
      await expect(active(page)).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, address).toBe(0);
    }
  });
}
