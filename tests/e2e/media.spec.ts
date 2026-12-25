import type { Page } from "@playwright/test";
import { standInPhoto } from "../../scripts/stand-ins";
import { servers } from "../setup/admin";
import { expect, test } from "./test";
import { signIn } from "./sign-in";

// These tests share one database, and each works on its own listing.
const listings = {
  "media-chromium": { order: "VG-001", upload: "VG-002", refuse: "VG-006" },
  "media-webkit": { order: "VG-001", upload: "VG-003", refuse: "VG-004" },
} as Record<string, Record<"order" | "upload" | "refuse", string>>;

test.beforeEach(({ context }) => signIn(context, {}, servers.development));

/** Clicks are ignored until React has taken over the page. */
async function ready(page: Page) {
  await page.waitForFunction(() => {
    const input = document.querySelector("main input[type=file]");
    return input && Object.keys(input).some((key) => key.startsWith("__react"));
  });
}

async function openListing(page: Page, reference: string) {
  await page.goto("/admin/media");
  const link = page.getByRole("link", { name: new RegExp(`^${reference},`) });
  await page.goto((await link.getAttribute("href"))!);
  await ready(page);
}

const photos = (page: Page) =>
  page.getByRole("list", { name: "Photographs in display order" }).locator(":scope > li");
const names = (page: Page) =>
  photos(page).locator("p.font-semibold.wrap-anywhere").allTextContents();
const file = async (name: string) => ({
  name,
  mimeType: "image/jpeg",
  buffer: await standInPhoto("#205080", name),
});

test("a photograph goes from upload to approval", async ({ page, context }, info) => {
  const { upload } = listings[info.project.name];
  await openListing(page, upload);
  const name = `${info.project.name}.jpg`;
  await page.getByLabel("Add photographs").setInputFiles([
    await file(name),
    { name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("x") },
    { name: "fake.jpg", mimeType: "image/jpeg", buffer: Buffer.from("<svg/>") },
  ]);
  const uploads = page.getByRole("list", { name: "Uploads" }).getByRole("listitem");
  await expect(uploads.nth(0)).toContainText("Waiting for your review");
  await expect(uploads.nth(1)).toContainText("not accepted here");
  await expect(uploads.nth(2)).toContainText("not of an accepted type");

  const card = photos(page).filter({ hasText: name });
  await expect(card).toHaveCount(1);
  await expect(card).toContainText("not been scanned for viruses");
  const preview = card.getByRole("img");
  await preview.scrollIntoViewIfNeeded();
  await expect(preview).toHaveJSProperty("complete", true);
  expect(await preview.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  // The preview needs the administrator's session.
  const src = (await preview.getAttribute("src"))!;
  await context.clearCookies();
  expect((await context.request.get(src)).status()).toBeGreaterThanOrEqual(400);
  await signIn(context, {}, servers.development);

  await card.getByRole("button", { name: "Approve" }).click();
  await expect(card.getByRole("alert")).toContainText("Confirm");
  await card.getByRole("checkbox").check();
  await card.getByRole("button", { name: "Approve" }).click();
  await expect(card.getByRole("alert")).toContainText("Describe");
  await card.getByLabel("Description").fill("A blue stand-in");
  await card.getByRole("button", { name: "Approve" }).click();
  // The panel closes once there is nothing left to decide.
  await expect(card.getByRole("checkbox")).toHaveCount(0);
  await card.getByText("Details and review").click();
  await expect(card.getByText("Approved", { exact: true })).toBeVisible();
});

test("an upload can be cancelled and tried again", async ({ page }, info) => {
  const { refuse } = listings[info.project.name];
  await openListing(page, refuse);
  let hold = true;
  await page.route("**/local-upload", async (route) => {
    // Holds the first attempt until it is cancelled.
    if (hold) return;
    await route.continue();
  });
  await page.getByLabel("Add photographs").setInputFiles(await file("cancelled.jpg"));
  await expect(page.getByRole("progressbar")).toBeVisible();
  await page.getByRole("button", { name: "Cancel cancelled.jpg" }).click();
  await expect(page.getByText("Cancelled.", { exact: true })).toBeVisible();
  hold = false;
  await page.getByRole("button", { name: "Try again with cancelled.jpg" }).click();
  await expect(page.getByText("Uploaded. Waiting for your review.")).toBeVisible();
  await expect(photos(page).filter({ hasText: "cancelled.jpg" })).toHaveCount(1);
});

test("photographs are reordered by keyboard and by dragging", async ({ page, isMobile }) => {
  await openListing(page, "VG-001");
  const before = await names(page);
  expect(before.length).toBeGreaterThan(2);
  const save = page.getByRole("button", { name: "Save order and cover" });
  await expect(save).toBeDisabled();

  const later = photos(page).nth(0).getByRole("button", { name: /^Later/ });
  await later.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Moved to position 2")).toBeVisible();
  // The focus travels with the photograph, so the key can be pressed again.
  await expect(photos(page).nth(1).getByRole("button", { name: /^Later/ })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Moved to position 3")).toBeVisible();
  const moved = [before[1], before[2], before[0], ...before.slice(3)];
  expect(await names(page)).toEqual(moved);
  await page.getByRole("button", { name: "Undo changes" }).click();
  expect(await names(page)).toEqual(before);

  // Phones have no mouse to drag with; the buttons above serve them.
  if (isMobile) return;
  await photos(page).nth(2).getByRole("img").dragTo(photos(page).nth(0).getByRole("img"));
  const dragged = [before[2], before[0], before[1], ...before.slice(3)];
  expect(await names(page)).toEqual(dragged);
  await photos(page).nth(1).getByRole("radio").check();
  await save.click();
  await expect(page.getByText("Order and cover saved.")).toBeVisible();
  await page.reload();
  await ready(page);
  expect(await names(page)).toEqual(dragged);
  await expect(photos(page).nth(1).getByRole("radio")).toBeChecked();
});

test("visitors get the approved report and nothing private", async ({ request }) => {
  const report = await request.get("/api/gems/demo-blue-sapphire/report");
  expect(report.status()).toBe(200);
  expect(report.headers()["content-type"]).toBe("image/jpeg");
  expect(report.headers()["cache-control"]).toContain("no-store");
  expect((await request.get("/api/gems/demo-hidden-draft/report")).status()).toBe(404);
  for (const path of ["originals/a.jpg", "..%2Fprivate%2Foriginals%2Fa.jpg", "../../.env"]) {
    expect((await request.get(`/dev/media/${path}`)).status(), path).toBe(404);
  }
});

for (const width of [320, 768, 1440]) {
  test(`the media screens fit ${width} pixels`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const open of [() => page.goto("/admin/media"), () => openListing(page, "VG-005")]) {
      await open();
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const { scrollWidth, clientWidth } = await page.evaluate(() => {
        const { scrollWidth, clientWidth } = document.documentElement;
        return { scrollWidth, clientWidth };
      });
      expect(scrollWidth).toBe(clientWidth);
    }
  });
}
