import type { Page } from "@playwright/test";
import { servers } from "../setup/admin";
import { choose, ownStone, ready } from "./storefront";
import { expect, test } from "./test";

// Runs against the production build. Each test has a browser of its own.

const control = (body: object) =>
  fetch(`${servers.built.control}/change-gem`, { method: "POST", body: JSON.stringify(body) });

const card = (page: Page, reference: string) =>
  page.getByRole("article").filter({ hasText: reference });
const toggle = (page: Page, list: "Wishlist" | "Compare", reference: string) =>
  card(page, reference).getByRole("button", { name: new RegExp(`^${list}`) });
/** Hidden on small phones for Compare, so read from the document. */
const headerLink = (page: Page, href: string) =>
  page.getByRole("banner").locator(`a[href='${href}']`).last();
const table = (page: Page) => page.getByRole("region", { name: "Comparison" });
const row = (page: Page, name: string) =>
  table(page).getByRole("row").filter({ has: page.getByRole("rowheader", { name, exact: true }) });

const stored = (page: Page) => page.evaluate(() => JSON.stringify({ ...localStorage }));

/** Puts lists in the browser before any page of the site runs. */
const start = (page: Page, lists: { wishlist?: string[]; compare?: string[] }) =>
  page.addInitScript((lists) => {
    if (sessionStorage.getItem("started")) return;
    sessionStorage.setItem("started", "yes");
    for (const [list, references] of Object.entries(lists)) {
      localStorage.setItem(`vithana-${list}`, JSON.stringify({ version: 1, references }));
    }
  }, lists);

async function open(page: Page, address: string) {
  await page.goto(address);
  await ready(page);
}

test("a guest saves stones, reloads, removes one and takes that back", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  await open(page, "/wishlist");
  await expect(page.getByRole("heading", { name: "Your wishlist is empty" })).toBeVisible();
  await page.getByRole("main").getByRole("link", { name: "Explore gemstones" }).click();
  await expect(page).toHaveURL("/gems");

  const save = toggle(page, "Wishlist", "VG-032");
  await expect(save).toHaveAttribute("aria-pressed", "false");
  await expect(save).toHaveAccessibleName("Wishlist Demo Grey Moonstone");
  await save.click();
  await expect(save).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL("/gems");
  await expect(headerLink(page, "/wishlist")).toHaveAccessibleName("Wishlist 1 gemstone");
  await toggle(page, "Wishlist", "VG-031").click();
  await expect(headerLink(page, "/wishlist")).toHaveAccessibleName("Wishlist 2 gemstones");
  // Comparing is a separate choice.
  await expect(toggle(page, "Compare", "VG-032")).toHaveAttribute("aria-pressed", "false");
  expect(JSON.parse(await stored(page))).toEqual({
    "vithana-wishlist": '{"version":1,"references":["VG-032","VG-031"]}',
  });

  await page.reload();
  await expect(toggle(page, "Wishlist", "VG-032")).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("banner").getByRole("link", { name: /^Wishlist/ }).click();
  await expect(page.getByText("2 gemstones saved")).toBeVisible();
  const cards = page.getByRole("main").getByRole("article").filter({ visible: true });
  await expect(cards).toHaveCount(2);

  await page.getByRole("button", { name: "Remove Demo Grey Moonstone" }).click();
  await expect(cards).toHaveCount(1);
  await expect(headerLink(page, "/wishlist")).toHaveAccessibleName("Wishlist 1 gemstone");
  const undo = page.getByRole("button", { name: /^Undo/ });
  await expect(undo).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText("VG-032");
  await expect(page.getByRole("button", { name: "Remove Demo Grey Moonstone" })).toBeFocused();

  // Clearing asks first.
  await page.getByRole("button", { name: "Clear wishlist" }).click();
  await expect(page.getByRole("button", { name: "Keep" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Clear wishlist" })).toBeFocused();
  await expect(cards).toHaveCount(2);
  await page.getByRole("button", { name: "Clear wishlist" }).click();
  await page.getByRole("button", { name: "Remove all" }).click();
  await expect(page.getByRole("heading", { name: "Your wishlist is empty" })).toBeVisible();
  await expect(headerLink(page, "/wishlist")).toHaveAccessibleName("Wishlist");
  await expect(page.getByRole("main")).toBeFocused();
  expect(errors).toEqual([]);
});

test("a comparison takes four stones, and a fifth is explained", async ({ page }) => {
  await open(page, "/gems");
  const chosen = ["VG-032", "VG-031", "VG-030", "VG-029"];
  await toggle(page, "Compare", chosen[0]).click();
  // One stone is enough to find the way.
  await expect(card(page, chosen[0]).getByRole("link", { name: "View comparison (1 of 4)" })).toBeVisible();
  for (const reference of chosen.slice(1)) await toggle(page, "Compare", reference).click();
  const fifth = toggle(page, "Compare", "VG-028");
  await fifth.click();
  await expect(fifth).toHaveAttribute("aria-pressed", "false");
  await expect(card(page, "VG-028").getByRole("alert")).toContainText("It holds up to 4 gemstones");
  // Choosing one again takes it out, and then there is room.
  await toggle(page, "Compare", chosen[3]).click();
  await expect(card(page, "VG-028").getByRole("alert")).toHaveCount(0);
  await fifth.click();
  await card(page, "VG-028").getByRole("link", { name: "View comparison (4 of 4)" }).click();
  await expect(page).toHaveURL("/compare");
  await expect(table(page).getByRole("columnheader")).toHaveText([
    "Gemstone", /VG-032/, /VG-031/, /VG-030/, /VG-028/,
  ]);
  await expect(headerLink(page, "/wishlist")).toHaveAccessibleName("Wishlist");

  await table(page).getByRole("button", { name: "Remove Demo Peach Moonstone" }).click();
  await expect(page.getByText("3 of 4 gemstones chosen")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Undo/ })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(table(page).getByRole("columnheader").nth(2)).toContainText("VG-031");
  await page.getByRole("button", { name: "Clear comparison" }).click();
  await expect(page.getByRole("heading", { name: "Nothing to compare yet" })).toBeVisible();
});

test("a comparison lines up what is known, missing and sold", async ({ page }) => {
  await start(page, { compare: ["VG-001", "VG-003", "VG-005", "VG-007"] });
  await open(page, "/compare");
  await expect(row(page, "Weight").getByRole("cell")).toHaveText(["1.52 ct", "Not specified", "0.98 ct"]);
  await expect(row(page, "Width").getByRole("cell")).toHaveText(["5.905 mm", "Not specified", "Not specified"]);
  await expect(row(page, "Price").getByRole("cell")).toHaveText([
    "USD 850.00", "USD 120.50", "USD 99.99Last listed price",
  ]);
  await expect(row(page, "Availability").getByRole("cell")).toHaveText(["Available", "Available", "Sold"]);
  await expect(row(page, "Natural or synthetic").getByRole("cell")).toHaveText([
    "Natural", "Not specified", "Synthetic",
  ]);
  for (const name of ["Photograph", "Gem type", "Length", "Depth", "Colour", "Cut", "Shape", "Clarity", "Transparency", "Origin", "Treatment", "Laboratory report"]) {
    await expect(row(page, name)).toHaveCount(1);
  }
  // No request for the sold stone.
  const actions = row(page, "Actions");
  await expect(actions.getByRole("link", { name: /^View gemstone/ })).toHaveCount(3);
  await expect(actions.getByRole("link", { name: /^Request a quotation/ })).toHaveCount(2);

  await choose(page, "LKR");
  await expect(row(page, "Price").getByRole("cell").first()).toHaveText("LKR 265,000.00");
  await expect(table(page).getByText("USD")).toHaveCount(0);

  // The archived stone gives nothing away but the ID the visitor had.
  const main = page.getByRole("main");
  await expect(main.getByText("VG-007 This gemstone is not listed at the moment.")).toBeVisible();
  await expect(main).not.toContainText("Demo Archived");
  await main.getByRole("button", { name: "Remove VG-007" }).click();
  await expect(main.getByText("not listed at the moment")).toHaveCount(0);

  // From here to the open form, without an account.
  await actions.getByRole("link", { name: "Request a quotation Demo Blue Sapphire" }).click();
  await expect(page).toHaveURL("/gems/demo-blue-sapphire?request=quotation");
  await expect(page.getByRole("heading", { name: "Request a quotation" })).toBeFocused();
  await expect(page.getByLabel("Your offer in LKR")).toBeVisible();
});

test("a stone withdrawn or sold meanwhile is shown as it is now", async ({ page }, info) => {
  const reference = ownStone(info, {
    chromium: "VG-022",
    webkit: "VG-023",
    firefox: "VG-017",
    android: "VG-015",
  });
  await start(page, { wishlist: [reference, "VG-006"] });
  try {
    await control({ reference, stock: "sold" });
    await open(page, "/wishlist");
    await expect(card(page, reference)).toContainText("Sold");
    await control({ reference, publication: "archived" });
    await page.reload();
    const main = page.getByRole("main");
    await expect(main.getByText("This gemstone is not listed at the moment.")).toHaveCount(2);
    await expect(main).not.toContainText("Hidden Draft");
    await main.getByRole("button", { name: "Remove VG-006" }).click();
    await expect(page.getByText("1 gemstone saved")).toBeVisible();
  } finally {
    await control({ reference, stock: "available", publication: "published" });
  }
});

test("the wishlist follows the currency", async ({ page }) => {
  await start(page, { wishlist: ["VG-001", "VG-005"] });
  await open(page, "/wishlist");
  await expect(card(page, "VG-001")).toContainText("USD 850.00");
  await choose(page, "LKR");
  await expect(card(page, "VG-001")).toContainText("LKR 265,000.00");
  await expect(card(page, "VG-005")).toContainText("LKR 31,000.50");
  await expect(page.getByRole("main").getByText("USD")).toHaveCount(0);
});

test("two tabs keep the same lists", async ({ page, context }) => {
  await open(page, "/gems");
  const other = await context.newPage();
  await open(other, "/wishlist");
  await toggle(page, "Wishlist", "VG-032").click();
  await expect(other.getByText("1 gemstone saved")).toBeVisible();
  await expect(other.getByRole("article")).toContainText("VG-032");
  await other.getByRole("button", { name: /^Remove/ }).click();
  await expect(toggle(page, "Wishlist", "VG-032")).toHaveAttribute("aria-pressed", "false");
  await expect(headerLink(page, "/wishlist")).toHaveAccessibleName("Wishlist");
});

test("a browser that refuses storage keeps the lists until a reload", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("Denied", "SecurityError");
      },
    }),
  );
  await open(page, "/gems");
  await toggle(page, "Wishlist", "VG-032").click();
  await expect(toggle(page, "Wishlist", "VG-032")).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("banner").getByRole("link", { name: /^Wishlist/ }).click();
  await expect(page.getByText("This browser does not keep your lists")).toBeVisible();
  await expect(page.getByText("1 gemstone saved")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Your wishlist is empty" })).toBeVisible();
});

test("damaged storage and a lost connection are survived", async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem("started")) return;
    sessionStorage.setItem("started", "yes");
    localStorage.setItem("vithana-wishlist", "{broken");
    localStorage.setItem("vithana-compare", '{"version":1,"references":["VG-001",7,"<b>"]}');
  });
  await open(page, "/wishlist");
  await expect(page.getByRole("heading", { name: "Your wishlist is empty" })).toBeVisible();
  await page.route("**/api/gems?*", (route) => route.abort());
  await open(page, "/compare");
  await expect(page.getByRole("alert").filter({ hasText: "could not load" })).toBeVisible();
  await expect(page.getByText("1 of 4 gemstones chosen")).toBeVisible();
  await page.unroute("**/api/gems?*");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(table(page)).toContainText("Demo Blue Sapphire");
  await expect(page.getByText("Choose at least one more gemstone")).toBeVisible();
});

for (const [width, height] of [[320, 568], [390, 844], [768, 1024], [1440, 900]]) {
  test(`four stones are compared at ${width} pixels`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const four = ["VG-001", "VG-002", "VG-004", "VG-005"];
    await start(page, { compare: four, wishlist: four });
    await open(page, "/compare");
    const label = row(page, "Weight").getByRole("rowheader");
    await label.scrollIntoViewIfNeeded();
    const spare = () =>
      page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
    expect(await spare()).toBe(0);
    const inside = () =>
      table(page).evaluate((element) => element.scrollWidth - element.clientWidth);
    const before = (await label.boundingBox())!;
    if (width < 768) {
      expect(await inside()).toBeGreaterThan(100);
      // The keyboard scrolls it, and the names of the rows stay.
      await table(page).focus();
      await table(page).evaluate((element) => element.scrollTo(9999, 0));
      await expect.poll(() => table(page).evaluate((element) => element.scrollLeft)).toBeGreaterThan(100);
      expect((await label.boundingBox())!.x).toBeCloseTo(before.x, 0);
      await expect(row(page, "Weight").getByRole("cell").last()).toBeInViewport({ ratio: 1 });
    } else {
      expect(await inside()).toBe(0);
    }
    const shots = process.env.GEM_SHOTS;
    const name = `${test.info().project.name}-${width}`;
    if (shots) {
      await page.waitForLoadState("networkidle");
      await page.screenshot({ path: `${shots}/${name}-compare.png`, fullPage: true });
    }
    await open(page, "/wishlist");
    await expect(page.getByText("4 gemstones saved")).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(4);
    expect(await spare()).toBe(0);
    if (shots) {
      await page.waitForLoadState("networkidle");
      await page.screenshot({ path: `${shots}/${name}-wishlist.png`, fullPage: true });
      await open(page, "/gems");
      await page.screenshot({ path: `${shots}/${name}-gems.png` });
    }
  });
}
