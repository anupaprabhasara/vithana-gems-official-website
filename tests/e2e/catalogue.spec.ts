import type { Page } from "@playwright/test";
import { ADMIN_URL } from "../setup/admin";
import { expect, test } from "./test";

// Runs against the production build with the 32 demo stones. Read-only.

/** On screen only: Next.js keeps the previous page in the document, hidden. */
const amounts = (page: Page) =>
  page
    .getByRole("main")
    .getByText(/^(USD|LKR) [\d,]+\.\d\d$/)
    .filter({ visible: true })
    .allTextContents();

/** Clicks are ignored until React has taken over the page. */
async function ready(page: Page) {
  await page.waitForFunction(() => {
    const button = document.querySelector("header [aria-pressed]");
    return button && Object.keys(button).some((key) => key.startsWith("__react"));
  });
}

/** The selector is in the header on wide screens and in the menu on phones. */
async function choose(page: Page, code: string) {
  await ready(page);
  const menuButton = page.getByRole("button", { name: "Menu", exact: true });
  const inMenu = await menuButton.isVisible();
  if (inMenu) await menuButton.click();
  const button = page.getByRole("button", { name: code, exact: true });
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
  if (inMenu) await page.getByRole("button", { name: "Close menu" }).click();
}

const isSorted = (list: string[]) => {
  const values = list.map((text) => Number(text.replace(/[^\d.]/g, "")));
  return values.every((value, index) => index === 0 || values[index - 1] <= value);
};

test("a visitor browses from the home page to a stone", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Browse gemstones" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Gemstones");
  await expect(page.getByRole("article")).toHaveCount(24);
  await expect(page.getByText("Showing 1 to 24 of 30")).toBeVisible();

  await page.getByRole("link", { name: "Next" }).click();
  await expect(page).toHaveURL("/gems?page=2");
  await expect(page.getByRole("article")).toHaveCount(6);
  const card = page.getByRole("article").filter({ hasText: "VG-001" });
  await expect(card).toContainText("Available");
  await expect(card).toContainText("1.52 ct");
  await expect(card).toContainText("USD 850.00");

  await card.getByRole("link").click();
  await expect(page).toHaveURL("/gems/demo-blue-sapphire");
  await expect(page).toHaveTitle("Demo Blue Sapphire (VG-001) | Vithana Gems");
  const stone = page.getByRole("article");
  await expect(stone).toContainText("USD 850.00");
  await expect(stone.getByRole("region", { name: "The stone" })).toContainText("5.905 mm");
  await expect(stone.getByRole("link", { name: /laboratory report/ })).toHaveAttribute(
    "href",
    "/api/gems/demo-blue-sapphire/report",
  );
  await expect(stone.getByRole("status")).toHaveCount(0);

  await ready(page);
  const second = stone.getByRole("button", { name: "Show photograph 2 of 3" });
  await second.click();
  await expect(second).toHaveAttribute("aria-pressed", "true");
});

test("missing, draft and archived stones answer 404", async ({ page, request }) => {
  for (const slug of ["missing", "demo-hidden-draft", "demo-archived", "Bad%20Slug"]) {
    const response = await request.get(`/gems/${slug}`);
    expect(response.status(), slug).toBe(404);
    expect(await response.text()).not.toMatch(/Hidden Draft|Demo Archived/);
  }
  await page.goto("/gems/demo-hidden-draft");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page not found");
  await expect(page).toHaveURL("/gems/demo-hidden-draft");
});

test("a page beyond the last one leads back", async ({ page }) => {
  await page.goto("/gems?page=9");
  await page.getByRole("link", { name: "Go to the first page" }).click();
  await expect(page.getByRole("article")).toHaveCount(24);
});

test("reserved and sold stones say so and offer others", async ({ page }) => {
  await page.goto("/gems/demo-reserved");
  const main = page.getByRole("main");
  await expect(main.getByRole("status")).toContainText("on hold");
  await expect(main.getByText("USD 310.00").first()).toBeVisible();
  const others = page.getByRole("region", { name: "Available gemstones" });
  await expect(others.getByRole("article")).toHaveCount(3);
  await expect(others.getByText("Available", { exact: true })).toHaveCount(3);

  await page.goto("/gems/demo-sold");
  await expect(main.getByRole("status")).toContainText("last listed price");
  await expect(main.getByText("USD 99.99")).toBeVisible();
  await expect(others.getByRole("article")).toHaveCount(3);
});

test("one choice changes every amount and the price order", async ({ page }) => {
  await page.goto("/gems?sort=price-asc&minPrice=5");
  await expect(page.getByRole("article")).toHaveCount(24);
  const dollars = await amounts(page);
  expect(dollars.every((text) => text.startsWith("USD")) && isSorted(dollars)).toBe(true);

  // Looks at every drawn frame for amounts that are mixed or out of order.
  await page.evaluate(() => {
    const frames = { seen: 0, wrong: 0 };
    Object.assign(window, { frames });
    const look = () => {
      const list = [...document.querySelectorAll("main article")]
        .filter((card) => card.checkVisibility({ visibilityProperty: true }))
        .map((card) => /(USD|LKR) ([\d,]+\.\d\d)/.exec(card.textContent)!);
      const values = list.map((match) => Number(match[2].replaceAll(",", "")));
      const mixed = new Set(list.map((match) => match[1])).size > 1;
      const unsorted = values.some((value, index) => value < values[index - 1]);
      frames.seen++;
      if (mixed || unsorted) frames.wrong++;
      requestAnimationFrame(look);
    };
    look();
  });
  await choose(page, "LKR");
  const frames = await page.evaluate(
    () => (window as unknown as { frames: { seen: number; wrong: number } }).frames,
  );
  expect(frames.seen).toBeGreaterThan(2);
  expect(frames.wrong).toBe(0);
  const rupees = await amounts(page);
  expect(rupees).toHaveLength(24);
  expect(rupees.every((text) => text.startsWith("LKR")) && isSorted(rupees)).toBe(true);
  // The limit was in dollars. The order is kept.
  await expect(page).toHaveURL("/gems?sort=price-asc");
  await expect(page.getByText("Your price limits were cleared")).toBeVisible();
});

test("going back after a change shows the new currency and its order", async ({ page }) => {
  await page.goto("/gems?sort=price-asc");
  await page.getByRole("article").first().getByRole("link").click();
  await expect(page.getByRole("region", { name: "The stone" })).toBeVisible();
  await choose(page, "LKR");
  await page.goBack();
  // Cards in the old order are hidden, and hidden ones are not counted.
  await expect(page.getByRole("article")).toHaveCount(24);
  const rupees = await amounts(page);
  expect(rupees.every((text) => text.startsWith("LKR")) && isSorted(rupees)).toBe(true);
});

test("the choice lasts through links and a reload", async ({ page }) => {
  await page.goto("/gems");
  await choose(page, "LKR");
  await page.getByRole("link", { name: "Next" }).click();
  const card = page.getByRole("article").filter({ hasText: "VG-001" });
  await expect(card).toContainText("LKR 265,000.00");
  await card.getByRole("link").click();
  await expect(page.getByRole("region", { name: "The stone" })).toBeVisible();
  await expect(page.getByRole("article")).toContainText("LKR 265,000.00");
  await page.reload();
  await expect(page.getByRole("article")).toContainText("LKR 265,000.00");
  expect(await page.content()).not.toContain("USD 850.00");
});

test("a shared address sets the currency from the first byte", async ({ page, request }) => {
  const address = "/gems/demo-blue-sapphire?currency=LKR";
  const html = await (await request.get(address)).text();
  expect(html).toContain("LKR 265,000.00");
  expect(html).not.toContain("USD 850.00");

  await page.goto(address);
  await ready(page);
  await page.goto("/gems");
  await expect(page.getByRole("article")).toHaveCount(24);
  expect((await amounts(page)).every((text) => text.startsWith("LKR"))).toBe(true);
  // An unknown code is no choice at all.
  await page.goto("/gems/demo-blue-sapphire?currency=EUR");
  await expect(page.getByRole("article")).toContainText("LKR 265,000.00");
});

test("two visitors keep their own currency", async ({ browser }) => {
  const visit = async (currency?: string) => {
    const context = await browser.newContext({ baseURL: ADMIN_URL });
    if (currency) {
      await context.addCookies([{ name: "currency", value: currency, url: ADMIN_URL }]);
    }
    return context;
  };
  const visitors = [await visit("LKR"), await visit("USD"), await visit()];
  const expected = ["LKR 265,000.00", "USD 850.00", "USD 850.00"];
  for (let round = 0; round < 3; round++) {
    const pages = await Promise.all(
      visitors.map(async (visitor) =>
        (await visitor.request.get("/gems/demo-blue-sapphire")).text(),
      ),
    );
    pages.forEach((html, index) => {
      for (const amount of new Set(expected)) {
        expect(html.includes(amount)).toBe(amount === expected[index]);
      }
    });
  }
  await Promise.all(visitors.map((visitor) => visitor.close()));
});

test("a second tab follows the currency chosen in the first", async ({ page, context }) => {
  await page.goto("/gems/demo-blue-sapphire");
  await ready(page);
  const other = await context.newPage();
  await other.goto("/gems");
  await choose(other, "LKR");
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(page.getByRole("article")).toContainText("LKR 265,000.00");
});

test("a browser without cookies still gets matching amounts and order", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(document, "cookie", { get: () => "", set: () => {} });
  });
  await page.goto("/gems?sort=price-asc");
  await choose(page, "LKR");
  await expect(page).toHaveURL("/gems?sort=price-asc&currency=LKR");
  await expect(page.getByRole("article").first().getByRole("link")).toBeVisible();
  const rupees = await amounts(page);
  expect(rupees.every((text) => text.startsWith("LKR")) && isSorted(rupees)).toBe(true);
});

for (const width of [320, 768, 1440]) {
  test(`the catalogue fits ${width} pixels`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const address of ["/gems", "/gems/demo-reserved"]) {
      await page.goto(address);
      await expect(page.getByRole("article").first()).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, address).toBe(0);
    }
  });
}
