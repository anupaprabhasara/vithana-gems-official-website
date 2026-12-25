import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { ADMIN_URL } from "../setup/admin";
import { signIn } from "./sign-in";
import { expect, stayLocal, test } from "./test";

// The owner moves stones by spreadsheet, against the production build. Runs
// after everything else, on stones of its own and on VG-020.

test.describe.configure({ mode: "default" });
test.beforeEach(({ context }) => signIn(context));

const ready = (page: Page) =>
  page.waitForFunction(() => {
    const button = document.querySelector("main form button, main button");
    return button && Object.keys(button).some((key) => key.startsWith("__react"));
  });
const csv = (text: string, name = "stones.csv") => ({
  name,
  mimeType: "text/csv",
  buffer: Buffer.from(text),
});
type Upload = Parameters<ReturnType<Page["getByLabel"]>["setInputFiles"]>[0];
async function upload(page: Page, file: Upload) {
  await page.goto("/admin/imports");
  await page.waitForFunction(() => {
    const field = document.querySelector("input[type=file]");
    return field && Object.keys(field).some((key) => key.startsWith("__react"));
  });
  await page.getByLabel("Spreadsheet").setInputFiles(file);
  await page.getByRole("button", { name: "Check the file" }).click();
}
const summary = (page: Page) => page.getByText(/^Lines: /);
const price = async (page: Page, reference: string) => {
  await page.goto(`/admin/gems?q=${reference}`);
  return page.getByRole("list", { name: "Gems" }).getByRole("listitem").innerText();
};

test("a file is corrected, reviewed, applied and undone", async ({ page }) => {
  await upload(page, csv("gem_id,name,price_usd\nIMP-1,First,10.005\n"));
  await expect(page.getByText("Nothing can be applied yet")).toBeVisible();
  await expect(page.getByText(/^Price in USD: /)).toBeVisible();
  await expect(page.getByRole("button", { name: "Apply the changes" })).toHaveCount(0);

  const added = Array.from({ length: 30 }, (_, n) => `IMP-${n + 1},Imported ${n + 1},10,`);
  await upload(page, csv(`gem_id,name,price_usd,price_lkr\n${added.join("\n")}\nVG-020,,1234.50,\n`));
  await expect(summary(page)).toHaveText("Lines: 31 to apply.");
  await expect(page.getByText(/One of these stones is published/)).toBeVisible();
  const line = page.getByRole("listitem").filter({ hasText: "VG-020" });
  await expect(line).toContainText("1234.50");
  const old = (await line.locator("del").innerText()).trim();

  // On a small phone nothing runs off the page.
  await page.setViewportSize({ width: 320, height: 640 });
  const overflow = () =>
    page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(await overflow()).toBe(0);
  await page.setViewportSize({ width: 1280, height: 900 });

  await ready(page);
  const apply = page.getByRole("button", { name: "Apply the changes" });
  await expect(apply).toBeDisabled();
  await page.getByLabel(/I have checked the changes/).check();
  await apply.click();
  await expect(page.getByText("Finished: 31 stones saved.")).toBeVisible();
  const address = page.url();
  expect(await price(page, "VG-020")).toContain("USD 1,234.50");
  expect(await price(page, "IMP-30")).toContain("Draft");

  await page.goto(address);
  await ready(page);
  await page.getByRole("button", { name: "Review undoing this import" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Undo stones.csv");
  await expect(page.getByText(/^This will put back 1 stone and archive 30 stones/)).toBeVisible();
  await page.getByLabel(/I have checked the changes/).check();
  await page.getByRole("button", { name: "Undo the import" }).click();
  await expect(page.getByText("Undone: 31 stones saved.")).toBeVisible();
  const [whole, cents] = old.split(".");
  expect(await price(page, "VG-020")).toContain(
    `USD ${whole.replace(/\B(?=(\d{3})+$)/g, ",")}.${cents}`,
  );
});

test("an Excel export comes back without a change", async ({ page }) => {
  await page.goto("/admin/imports");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^vithana-stones-[\d-]+\.xlsx$/);
  const body = readFileSync(await file.path());
  await upload(page, {
    name: "export.xlsx",
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: body,
  });
  await expect(page.getByText("There is nothing to change")).toBeVisible();
  await expect(summary(page)).toHaveText(/^Lines: \d+ without a change\.$/);
  await ready(page);
  await page.getByRole("button", { name: "Discard this review" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Spreadsheets");

  for (const width of [320, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.getByText("Columns and allowed values").scrollIntoViewIfNeeded();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    ).toBe(0);
  }

  await upload(page, csv("gem_id,name\nIMP-X,=1+1\n"));
  await expect(page.getByRole("alert").filter({ hasText: "looks like a formula" })).toBeVisible();
});

test("without a session no file is accepted or given out", async ({ page, browser }) => {
  await upload(page, csv("gem_id,name\nIMP-900,Private\n", "private.csv"));
  await expect(summary(page)).toBeVisible();
  const id = page.url().split("/").at(-1);
  const guest = await browser.newContext({ baseURL: ADMIN_URL });
  await stayLocal(guest);
  for (const path of [
    "/api/admin/gems/export?format=csv",
    "/api/admin/imports/template?format=csv",
    `/api/admin/imports/${id}/file?content=original`,
    `/api/admin/imports/${id}/file?content=snapshot&format=csv`,
  ]) {
    const allowed = await page.request.get(path);
    expect(allowed.status(), path).toBe(200);
    expect(allowed.headers()["content-disposition"], path).toContain("attachment");
    expect(allowed.headers()["cache-control"], path).toContain("no-store");
    const refused = await guest.request.get(path);
    expect(refused.status(), path).toBeGreaterThanOrEqual(400);
    expect(await refused.text(), path).not.toMatch(/gem_id|IMP-900/);
  }
  const send = (request: typeof guest.request, type = "application/octet-stream") =>
    request.post("/api/admin/imports?name=x.csv", {
      headers: { "content-type": type },
      data: Buffer.from("gem_id,name\nIMP-901,Guest\n"),
    });
  expect((await send(guest.request)).status()).toBeGreaterThanOrEqual(400);
  expect((await send(page.request, "text/plain")).status()).toBe(415);
  for (const path of ["/admin/imports", `/admin/imports/${id}`]) {
    const visitor = await guest.newPage();
    await visitor.goto(path);
    await expect(visitor).toHaveURL(/\/admin\/sign-in$/);
    await visitor.close();
  }
  await guest.close();
});
