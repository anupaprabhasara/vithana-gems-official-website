import type { Locator, Page } from "@playwright/test";
import { suggestSlug } from "@/lib/gem-form";
import { servers } from "../setup/admin";
import { choose, ownStone, ready } from "./storefront";
import { expect, test } from "./test";

// Runs against the production build. VG-001 has three photographs and a report,
// VG-002 a single photograph.
const GEM = "/gems/demo-blue-sapphire";

const control = (path: string, body: object) =>
  fetch(`${servers.built.control}${path}`, { method: "POST", body: JSON.stringify(body) });

const photographs = (page: Page) => page.getByRole("region", { name: "Photographs" });
const viewer = (page: Page) => page.getByRole("dialog", { name: /^Photographs of/ });
const scrollY = (page: Page) => page.evaluate(() => window.scrollY);

async function openGem(page: Page, address = GEM) {
  await page.goto(address);
  await ready(page);
  return photographs(page);
}

async function enlarge(page: Page) {
  await photographs(page).getByRole("button", { name: /^Enlarge/ }).click();
  await expect(viewer(page)).toBeVisible();
  return viewer(page);
}

/** A finger drawn across the middle of an element. */
async function swipe(target: Locator, by: number, down = 0) {
  await target.evaluate(
    (element, { by, down }) => {
      const box = element.getBoundingClientRect();
      const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
      const send = (type: string, clientX: number, clientY: number) =>
        element.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true, isPrimary: true, pointerType: "touch", pointerId: 9, clientX, clientY,
          }),
        );
      send("pointerdown", x, y);
      send("pointermove", x + by, y + down);
      send("pointerup", x + by, y + down);
    },
    { by, down },
  );
}

/** The part of the picture in the middle of the stage, as shares of its size. */
const middle = (dialog: Locator) =>
  dialog.evaluate((element) => {
    const picture = element.querySelector("img")!.getBoundingClientRect();
    const stage = [...element.querySelectorAll("div")]
      .find((item) => getComputedStyle(item).containerType === "size")!
      .getBoundingClientRect();
    return {
      x: (stage.left + stage.width / 2 - picture.left) / picture.width,
      y: (stage.top + stage.height / 2 - picture.top) / picture.height,
      width: picture.width,
      stage: stage.width,
    };
  });

test("photographs follow the arrow keys, buttons and swipes, in order", async ({ page }) => {
  const gallery = await openGem(page);
  const at = (number: number) =>
    expect(gallery.getByText(`Photograph ${number} of 3`, { exact: true })).toBeVisible();
  const thumbnails = gallery.getByRole("toolbar", { name: "All photographs" }).getByRole("button");
  await at(1);
  await gallery.getByRole("button", { name: "Next photograph" }).click();
  await at(2);
  await expect(gallery.getByRole("img", { name: /^Stand-in 2/ }).first()).toBeVisible();

  // One tab stop. The arrow keys move the choice and the focus together.
  await expect(gallery.locator("[role=toolbar] button[tabindex='0']")).toHaveCount(1);
  await thumbnails.nth(1).focus();
  await page.keyboard.press("ArrowRight");
  await at(3);
  await expect(thumbnails.nth(2)).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await at(1);
  await page.keyboard.press("End");
  await at(3);
  await page.keyboard.press("Home");
  await at(1);

  const large = gallery.getByRole("button", { name: /^Enlarge/ });
  await swipe(large, -120);
  await at(2);
  await swipe(large, 120);
  await at(1);
  // Scrolling the page with a finger is no swipe.
  await swipe(large, -60, 200);
  await at(1);
});

test("the full screen zooms, pans and closes by keyboard", async ({ page }) => {
  await openGem(page);
  const opener = photographs(page).getByRole("button", { name: /^Enlarge/ });
  await opener.focus();
  await page.evaluate(() => window.scrollTo(0, 60));
  const place = await scrollY(page);
  await page.keyboard.press("Enter");
  const dialog = viewer(page);
  await expect(dialog.getByRole("button", { name: "Close photographs" })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(dialog.getByText("Photograph 2 of 3")).toBeVisible();

  // The original is asked for only now.
  const full = dialog.locator("img[src*='/photos/']");
  await expect(full).toHaveCount(0);
  const fitted = await middle(dialog);
  expect(fitted.width).toBeLessThanOrEqual(fitted.stage + 1);
  await page.keyboard.press("+");
  await expect(dialog.getByText("200%")).toBeVisible();
  await expect(full).toHaveCount(1);
  await expect.poll(async () => (await middle(dialog)).width).toBeCloseTo(fitted.width * 2, 0);
  const before = await middle(dialog);
  expect(before.x).toBeCloseTo(0.5, 1);
  await page.keyboard.press("ArrowDown");
  await expect.poll(async () => (await middle(dialog)).y).toBeGreaterThan(before.y + 0.05);
  // While enlarged, arrows pan and leave the choice alone.
  await expect(dialog.getByText("Photograph 2 of 3")).toBeVisible();
  await page.keyboard.press("-");
  await expect(dialog.getByText("100%")).toBeVisible();
  await expect(full).toHaveCount(0);

  // Tab stays inside, and a control keeps the focus at its limit.
  await dialog.getByRole("button", { name: "Next photograph" }).focus();
  await page.keyboard.press("Tab");
  await expect(dialog.getByRole("button", { name: "Close photographs" })).toBeFocused();
  const more = dialog.getByRole("button", { name: "Zoom in" });
  await more.focus();
  for (let press = 0; press < 5; press++) await page.keyboard.press("Enter");
  await expect(dialog.getByText("400%")).toBeVisible();
  await expect(more).toBeFocused();
  await expect(more).toHaveAttribute("aria-disabled", "true");

  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
  expect(await scrollY(page)).toBe(place);
  // The page shows what was looked at last.
  // The closed full screen may still be in the document for a moment, unseen.
  await expect(photographs(page).getByText("Photograph 2 of 3").filter({ visible: true })).toHaveCount(1);
});

test("a mouse zooms into a point and drags the photograph", async ({ page, isMobile }) => {
  test.skip(isMobile, "Phones have no mouse.");
  await openGem(page);
  const dialog = await enlarge(page);
  const box = (await dialog.getByRole("img", { name: /^Stand-in 1/ }).boundingBox())!;
  const [x, y] = [box.x + box.width * 0.4, box.y + box.height * 0.4];
  await page.mouse.click(x, y);
  await expect(dialog.getByText("200%")).toBeVisible();
  const before = await middle(dialog);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y - 100, { steps: 4 });
  await page.mouse.up();
  await expect.poll(async () => (await middle(dialog)).y).toBeGreaterThan(before.y + 0.03);
  // Letting go after dragging is not a click.
  await expect(dialog.getByText("200%")).toBeVisible();
  await page.mouse.click(x, y);
  await expect(dialog.getByText("100%")).toBeVisible();
});

test("a finger swipes, taps to zoom and does not swipe when enlarged", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Needs a touch screen.");
  await openGem(page);
  await photographs(page).getByRole("button", { name: /^Enlarge/ }).tap();
  const dialog = viewer(page);
  await swipe(dialog.getByRole("img", { name: /^Stand-in 1/ }), -120);
  await expect(dialog.getByText("Photograph 2 of 3")).toBeVisible();
  await dialog.getByRole("img", { name: /^Stand-in 2/ }).tap();
  await expect(dialog.getByText("200%")).toBeVisible();
  await swipe(dialog.getByRole("img", { name: /^Stand-in 2/ }), -120);
  await expect(dialog.getByText("Photograph 2 of 3")).toBeVisible();
  await dialog.getByRole("button", { name: "Close photographs" }).tap();
  await expect(dialog).toHaveCount(0);
});

test("a single photograph has no steps, and one that fails says so", async ({ page }) => {
  const gallery = await openGem(page, "/gems/demo-tied-price");
  await expect(gallery.getByRole("toolbar")).toHaveCount(0);
  await expect(gallery.getByRole("button")).toHaveCount(1);
  const dialog = await enlarge(page);
  await page.keyboard.press("ArrowRight");
  await expect(dialog.getByRole("img", { name: /^Stand-in 1/ })).toBeVisible();
  await expect(dialog.getByRole("button", { name: /photograph$/ })).toHaveCount(0);
  await page.keyboard.press("Escape");

  await page.route("**/_next/image?*", (route) => route.abort());
  await page.route("**/photos/*", (route) => route.abort());
  await page.goto("/gems/demo-reserved");
  await expect(
    photographs(page).getByText("Photograph could not be loaded").first(),
  ).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Demo Reserved Garnet");
});

test("a small screen keeps the button in reach without covering the end", async ({ page, isMobile }) => {
  await openGem(page);
  const button = page.getByRole("button", { name: "Request a quotation" });
  await expect(button).toBeInViewport({ ratio: 1 });
  if (!isMobile) return;
  await page.evaluate(() => window.scrollTo(0, 700));
  await expect(button).toBeInViewport({ ratio: 1 });
  // At its own place it lies below the last fact, not over it.
  const last = page.getByRole("region", { name: "Origin and treatment" });
  await last.evaluate((element) => element.scrollIntoView({ block: "end" }));
  const [facts, bar] = [(await last.boundingBox())!, (await button.boundingBox())!];
  expect(facts.y + facts.height).toBeLessThanOrEqual(bar.y);
  await button.click();
  await expect(page.getByRole("heading", { name: "Request a quotation" })).toBeInViewport();
});

test("similar stones follow, and a sold one offers no request", async ({ page }) => {
  await openGem(page);
  const similar = page.getByRole("region", { name: "Similar available gemstones" });
  await expect(similar.getByRole("article")).toHaveCount(4);
  await expect(similar).not.toContainText("VG-001");
  await page.goto("/gems/demo-sold");
  await expect(page.getByText("This gemstone has been sold")).toBeVisible();
  await expect(page.getByRole("button", { name: "Request a quotation" })).toHaveCount(0);
  await expect(similar.getByRole("article")).toHaveCount(4);
});

test("a report withdrawn while the page is open is explained", async ({ page, context }, info) => {
  const [reference, name] = ownStone(info, {
    chromium: ["VG-016", "Demo Orange Garnet"],
    webkit: ["VG-024", "Demo Black Spinel"],
    firefox: ["VG-032", "Demo Grey Moonstone"],
    android: ["VG-008", "Demo Blue Sapphire"],
  });
  const address = `/gems/${suggestSlug(name, reference)}`;
  await openGem(page, address);
  const link = page.getByRole("link", { name: /laboratory report/ });
  await expect(link).toBeVisible();
  await control("/change-report", { reference, state: "withdrawn" });
  const [tab] = await Promise.all([context.waitForEvent("page"), link.click()]);
  await expect(tab.getByRole("heading", { level: 1 })).toHaveText("This report is not available");
  expect((await context.request.get(`/api${address}/report`)).status()).toBe(404);
  await tab.getByRole("link", { name: "Return to the gemstone" }).click();
  await expect(tab.getByRole("heading", { level: 1 })).toHaveText(name);
  await expect(link.and(page.locator(":visible"))).toBeVisible();
  await expect(tab.getByRole("link", { name: /laboratory report/ })).toHaveCount(0);
  await control("/change-report", { reference, state: "approved" });
});

test("filtered results return after the full screen was used", async ({ page }) => {
  const address = "/gems?type=sapphire&sort=price-asc";
  await page.goto(address);
  const card = page.getByRole("article").filter({ hasText: "VG-001" });
  await card.scrollIntoViewIfNeeded();
  const place = await scrollY(page);
  await card.getByRole("link").click();
  await expect(page.getByRole("region", { name: "The stone" })).toBeVisible();
  await enlarge(page);
  await page.goBack();
  await expect(page).toHaveURL(address);
  await expect(viewer(page)).toBeHidden();
  await expect.poll(() => scrollY(page)).toBe(place);
  // Coming forward again shows the page, not the full screen.
  await page.goForward();
  await expect(page.getByRole("region", { name: "The stone" })).toBeVisible();
  await expect(viewer(page)).toBeHidden();
  await choose(page, "LKR");
  await expect(page.getByRole("article").first()).toContainText("LKR 265,000.00");
});

for (const [width, height] of [[320, 568], [390, 844], [844, 390], [1024, 768], [1440, 900]]) {
  test(`the stone and its photographs fit ${width} by ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openGem(page);
    await expect(page.getByRole("region", { name: "Similar available gemstones" })).toBeVisible();
    const spare = () =>
      page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
    expect(await spare()).toBe(0);
    const shots = process.env.GEM_SHOTS;
    const name = `${test.info().project.name}-${width}`;
    if (shots) {
      await page.screenshot({ path: `${shots}/${name}-view.png` });
      await page.screenshot({ path: `${shots}/${name}-page.png`, fullPage: true });
    }
    // Held sideways, a phone still shows the whole stone at once.
    const large = photographs(page).getByRole("button", { name: /^Enlarge/ });
    expect((await large.boundingBox())!.height).toBeLessThanOrEqual(Math.max(320, height));
    const dialog = await enlarge(page);
    for (const label of ["Close photographs", "Zoom in", "Next photograph"]) {
      await expect(dialog.getByRole("button", { name: label })).toBeInViewport({ ratio: 1 });
    }
    const { width: picture, stage } = await middle(dialog);
    expect(picture).toBeLessThanOrEqual(stage + 1);
    if (shots) {
      await page.waitForLoadState("networkidle");
      await page.screenshot({ path: `${shots}/${name}-full.png` });
      await dialog.getByRole("button", { name: "Zoom in" }).click();
      await page.waitForLoadState("networkidle");
      await page.screenshot({ path: `${shots}/${name}-zoom.png` });
    }
  });
}
