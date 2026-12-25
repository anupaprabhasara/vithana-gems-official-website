import type { Page } from "@playwright/test";
import { expect, test } from "./test";

const PHONE = { width: 375, height: 667 };

const menuButton = (page: Page) =>
  page.getByRole("button", { name: "Menu", exact: true });
const menu = (page: Page) => page.getByRole("dialog", { name: "Menu" });

/** Clicks are ignored until React has taken over the page. */
async function open(page: Page, size?: { width: number; height: number }) {
  if (size) await page.setViewportSize(size);
  await page.goto("");
  await page.waitForFunction(() => {
    const button = document.querySelector("main button");
    return button && Object.keys(button).some((key) => key.startsWith("__react"));
  });
}

async function openMenu(page: Page) {
  await menuButton(page).click();
  await expect(menu(page)).toBeVisible();
}

const scrollTop = (page: Page) => page.evaluate(() => window.scrollY);

for (const width of [320, 375, 768, 1024, 1440]) {
  test(`nothing overflows sideways at ${width} pixels`, async ({ page }) => {
    await open(page, { width, height: 900 });
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
    // The visible navigation is either the full bar or the menu, never both.
    await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible({
      visible: width >= 1024,
    });
    await expect(menuButton(page)).toBeVisible({ visible: width < 1024 });
  });
}

test("the menu holds focus and gives it back", async ({ page }) => {
  await open(page, PHONE);
  await openMenu(page);

  const close = menu(page).getByRole("button", { name: "Close menu" });
  const lastLink = menu(page).getByRole("link").last();
  await lastLink.focus();
  await page.keyboard.press("Tab");
  await expect(close).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(lastLink).toBeFocused();

  // Tab all the way round: focus never reaches the page behind.
  for (let press = 0; press < 25; press++) {
    await page.keyboard.press("Tab");
    expect(
      await page.evaluate(
        () => document.activeElement?.closest("dialog") !== null,
      ),
    ).toBe(true);
  }

  await page.keyboard.press("Escape");
  await expect(menu(page)).toBeHidden();
  await expect(menuButton(page)).toBeFocused();
});

test("the menu closes by button, backdrop, link and Back", async ({ page }) => {
  await open(page, { width: 768, height: 900 });

  await openMenu(page);
  await menu(page).getByRole("button", { name: "Close menu" }).click();
  await expect(menu(page)).toBeHidden();
  await expect(menuButton(page)).toBeFocused();

  await openMenu(page);
  await page.mouse.click(740, 400);
  await expect(menu(page)).toBeHidden();

  // A history entry on this same page, so Back does not unload it.
  await page.evaluate(() => history.pushState(history.state, "", "#here"));
  await openMenu(page);
  await page.evaluate(() => history.back());
  await expect(menu(page)).toBeHidden();

  await openMenu(page);
  await menu(page).getByRole("link", { name: "Home" }).click();
  await expect(page).toHaveURL(/3101\/$/);
  await expect(menu(page)).toBeHidden();
});

test("the page stays where it was behind the menu", async ({ page, isMobile }) => {
  await open(page, PHONE);
  // Focus must return without scrolling up to the header button.
  await page.evaluate(() => window.scrollTo(0, 600));
  await expect.poll(() => scrollTop(page)).toBe(600);
  await menuButton(page).evaluate((button: HTMLElement) => button.click());
  await expect(menu(page)).toBeVisible();

  if (!isMobile) {
    await page.mouse.move(180, 400);
    await page.mouse.wheel(0, 2000);
    await page.waitForTimeout(200);
  }
  expect(await scrollTop(page)).toBe(600);
  await page.keyboard.press("Escape");
  await expect(menu(page)).toBeHidden();
  expect(await scrollTop(page)).toBe(600);
  await expect(page.locator("html")).not.toHaveCSS("overflow-y", "hidden");
});

test("the menu survives rotation", async ({ page }) => {
  await open(page, PHONE);
  await openMenu(page);

  // A phone on its side: still open, and every link can be scrolled to.
  await page.setViewportSize({ width: 667, height: 375 });
  await expect(menu(page)).toBeVisible();
  const lastLink = menu(page).getByRole("link").last();
  await lastLink.scrollIntoViewIfNeeded();
  await expect(lastLink).toBeInViewport();

  // A tablet on its side shows the full navigation instead.
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(menu(page)).toBeHidden();
  await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
  await expect(page.locator("html")).not.toHaveCSS("overflow-y", "hidden");
});

test("choosing LKR changes every price without converting", async ({ page }) => {
  await open(page, { width: 1440, height: 900 });
  const cards = page.getByRole("region", { name: "Product cards" });
  await expect(cards.getByText("USD 123,456.50")).toHaveCount(3);

  const lkr = page.getByRole("banner").getByRole("button", { name: "LKR" });
  await lkr.click();
  await expect(lkr).toHaveAttribute("aria-pressed", "true");
  await expect(cards.getByText("LKR 38,450,000.00")).toHaveCount(3);
  await expect(cards.getByText("USD")).toHaveCount(0);
  await expect(cards.getByText("Price not shown")).toHaveCount(1);
});

test("search opens the catalogue with the words typed", async ({ page }) => {
  await open(page, PHONE);
  await openMenu(page);
  const box = menu(page).getByRole("searchbox", { name: "Search gemstones" });
  await box.fill("blue sapphire");
  await box.press("Enter");
  await expect(page).toHaveURL(/\/gems\?q=blue(\+|%20)sapphire$/);
});

test("form errors are announced and tied to their field", async ({ page }) => {
  await open(page);
  const form = page.getByRole("region", { name: "Form", exact: true });
  const name = form.getByRole("textbox", { name: "Your name" });
  const submit = form.getByRole("button", { name: "Check form" });

  await submit.click();
  await expect(form.getByRole("alert")).toContainText("Please check the form");
  await expect(name).toHaveAttribute("aria-invalid", "true");
  await expect(name).toHaveAccessibleDescription("Enter your name.");

  await name.fill("A visitor");
  await submit.click();
  await expect(form.getByRole("status")).toContainText("The form is complete");
  await expect(name).not.toHaveAttribute("aria-invalid");
});

test("filters can be removed, cleared and reset", async ({ page }) => {
  await open(page);
  const filters = page.getByRole("region", { name: "Filters" });
  await filters.getByRole("checkbox", { name: "Pink", exact: true }).check();
  await filters.getByRole("button", { name: "Remove filter: Blue" }).click();
  await expect(filters.getByRole("checkbox", { name: "Blue" })).not.toBeChecked();
  await filters.getByRole("button", { name: "Clear all" }).click();
  await expect(filters.getByText("No gemstones match")).toBeVisible();
  await filters.getByRole("button", { name: "Reset filters" }).click();
  await expect(filters.getByRole("checkbox", { name: "Blue" })).toBeChecked();
});

test("image space is held while a photo loads", async ({ page }) => {
  await open(page, PHONE);
  const frames = page.getByRole("article").locator("> div:first-child");
  await expect(frames).toHaveCount(4);
  for (const frame of await frames.all()) {
    const box = (await frame.boundingBox())!;
    expect(box.width).toBeGreaterThan(300);
    expect(Math.abs(box.width - box.height)).toBeLessThan(1);
  }
});
