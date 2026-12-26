import type { Page } from "@playwright/test";
import { standInPhoto } from "../../scripts/stand-ins";
import { servers } from "../setup/admin";
import { signIn } from "./sign-in";
import { expect, test } from "./test";

// The projects share one database, so each works on its own gems. None of
// these is used by media.spec.ts.
const owned = {
  "media-chromium": { cycle: "E2E-1", stale: "VG-008", leave: "VG-010", copy: "E2E-3" },
  "media-webkit": { cycle: "E2E-2", stale: "VG-009", leave: "VG-011", copy: "E2E-4" },
} as Record<string, Record<"cycle" | "stale" | "leave" | "copy", string>>;

// The development server compiles each screen when it is first opened.
test.describe.configure({ timeout: 90_000 });
const COMPILING = { timeout: 20_000 };

test.beforeEach(({ context }) => signIn(context, {}, servers.development));

/** Clicks are ignored until React has taken over the page. */
async function ready(page: Page) {
  await page.waitForFunction(() => {
    const field = document.querySelector("main input:not([type=hidden])");
    return field && Object.keys(field).some((key) => key.startsWith("__react"));
  });
}

async function openGem(page: Page, reference: string) {
  await page.goto(`/admin/gems?q=${reference}`);
  const link = page.getByRole("list", { name: "Gems" }).getByRole("link");
  await page.goto((await link.getAttribute("href"))!);
  await ready(page);
}

const field = (page: Page, label: string | RegExp) => page.getByLabel(label).first();
const saveButton = (page: Page) => page.getByRole("button", { name: "Save changes" });
const listing = (page: Page) => page.getByRole("region", { name: "Listing", exact: true });

test("a gem is created, edited, published, reserved, released and sold", async ({
  page,
  request,
}, info) => {
  const { cycle } = owned[info.project.name];
  // What a visitor receives, who has no session.
  const address = `/gems/browser-test-stone-${cycle.toLowerCase()}`;
  const visit = (path: string) => request.get(path, { maxRedirects: 0 });
  page.on("dialog", (dialog) => dialog.accept());
  await page.goto("/admin/gems/new");
  await ready(page);
  await field(page, "Reference").fill(cycle);
  await field(page, /^Price in USD/).fill("1,000");
  await page.getByRole("button", { name: "Save draft" }).click();
  // Refused beside the fields, and nothing typed is lost.
  await expect(page.getByText("Enter a name", { exact: true })).toBeVisible();
  await expect(page.getByText(/no commas$/).last()).toBeVisible();
  await expect(field(page, /^Price in USD/)).toHaveValue("1,000");
  await expect(field(page, "Reference")).toHaveValue(cycle);
  // The first wrong field on the page, not the web address, which is checked first.
  await expect(field(page, "Name")).toBeFocused();

  await field(page, "Name").fill("Browser test stone");
  await expect(field(page, "Web address")).toHaveValue(
    `browser-test-stone-${cycle.toLowerCase()}`,
  );
  await field(page, /^Price in USD/).fill("1000");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Browser test stone",
    COMPILING,
  );
  await ready(page);

  await expect(page.getByRole("button", { name: "Publish", exact: true })).toBeDisabled();
  await expect(page.getByRole("list", { name: "Needed to publish" })).toContainText("LKR price");
  await field(page, /^Price in LKR/).fill("310000");
  await field(page, /^Category/).selectOption({ label: "Demo Spinels" });
  await field(page, /^Weight/).fill("1.25");
  await saveButton(page).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
  await expect(field(page, /^Price in LKR/)).toHaveValue("310000.00");

  await page.getByLabel("Add photographs").setInputFiles({
    name: "stone.jpg",
    mimeType: "image/jpeg",
    buffer: await standInPhoto("#205080", cycle),
  });
  const card = page
    .getByRole("list", { name: "Photographs in display order" })
    .locator(":scope > li");
  await card.getByRole("checkbox").check();
  await card.getByLabel("Description").fill("A blue stand-in");
  await card.getByRole("button", { name: "Approve" }).click();

  expect((await visit(address)).status()).toBe(404);
  const publish = page.getByRole("button", { name: "Publish", exact: true });
  await expect(publish).toBeEnabled();
  await publish.click();
  await expect(listing(page)).toContainText("Visitors can see it");

  const availability = page.getByRole("region", { name: "Availability" });
  await availability.getByRole("button", { name: "Mark as reserved" }).click();
  await availability.getByRole("button", { name: /^Release/ }).click();
  await expect(availability.getByRole("status")).toHaveText("Available");
  await availability.getByRole("button", { name: "Mark as sold" }).click();
  await expect(availability.getByRole("status")).toHaveText("Sold");
  await expect(page.getByRole("list", { name: "History" })).toContainText(
    "Availability: Available to Sold",
  );

  expect(await (await visit(address)).text()).toContain("This gemstone has been sold");
  await availability.getByText("Correct a mistaken sale").click();
  await availability.getByLabel("What went wrong").fill("Wrong stone");
  await availability.getByRole("button", { name: "Correct availability" }).click();
  await expect(availability.getByRole("alert")).toContainText("Confirm");
  await availability.getByRole("checkbox").check();
  await availability.getByRole("button", { name: "Correct availability" }).click();
  await expect(availability.getByRole("status")).toHaveText("Available");

  await listing(page).getByRole("link", { name: "Preview" }).click();
  await expect(page.getByText("This is what visitors receive now")).toBeVisible();
  await expect(page.getByText("USD 1,000.00")).toBeVisible();
  await expect(page.getByText("1.25 ct").first()).toBeVisible();
  await page.getByRole("link", { name: "Back to editing" }).click();

  // The old address keeps working for visitors, with the currency it names.
  await ready(page);
  await field(page, "Web address").fill(`renamed-${cycle.toLowerCase()}`);
  await saveButton(page).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
  const moved = await visit(`${address}?currency=LKR`);
  expect(moved.status()).toBe(308);
  const target = moved.headers().location;
  expect(target).toMatch(new RegExp(`/gems/renamed-${cycle.toLowerCase()}\\?currency=LKR$`));
  const renamed = await visit(target);
  expect(renamed.status()).toBe(200);
  expect(await renamed.text()).toContain("LKR 310,000.00");

  await listing(page).getByRole("button", { name: "Unpublish" }).click();
  await expect(listing(page)).toContainText("private draft");
  expect((await visit(address)).status()).toBe(404);
  expect((await visit(target)).status()).toBe(404);
  await listing(page).getByRole("button", { name: "Archive" }).click();
  await expect(listing(page)).toContainText("archived");
  await expect(field(page, "Name")).toBeDisabled();
  await page.goto(`/admin/gems?q=${cycle}`);
  await expect(page.getByText("No matching gems")).toBeVisible();
  await page.goto(`/admin/gems?q=${cycle}&listing=archived`);
  await expect(page.getByRole("list", { name: "Gems" }).getByRole("listitem")).toHaveCount(1);
});

test("a stale save shows what changed and keeps both sides", async ({ page, context }, info) => {
  const { stale } = owned[info.project.name];
  await openGem(page, stale);
  const other = await context.newPage();
  await openGem(other, stale);
  await field(other, /^Price in USD/).fill("801.00");
  await field(other, /^Colour/).fill("Newer colour");
  await saveButton(other).click();
  await expect(other.getByText("Saved.", { exact: true })).toBeVisible();
  await other.close();

  await field(page, /^Colour/).fill("My colour");
  await field(page, /^Clarity/).fill("My clarity");
  await saveButton(page).click();
  const changes = page.getByRole("list", { name: "Changed elsewhere" });
  await expect(changes.getByRole("listitem")).toHaveCount(2);
  await expect(changes).toContainText("801.00");
  await expect(changes).toContainText("Newer colour");
  await expect(changes).toContainText("My colour");
  await page.getByRole("button", { name: "Keep my changes" }).click();
  await expect(field(page, /^Price in USD/)).toHaveValue("801.00");
  await expect(field(page, /^Colour/)).toHaveValue("My colour");
  await saveButton(page).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
  await page.reload();
  await expect(field(page, /^Colour/)).toHaveValue("My colour");
  await expect(field(page, /^Clarity/)).toHaveValue("My clarity");
  await expect(field(page, /^Price in USD/)).toHaveValue("801.00");
});

test("leaving with unsaved work asks first", async ({ page }, info) => {
  await openGem(page, owned[info.project.name].leave);
  const address = page.url();
  await field(page, /^Cut/).fill("Unsaved");
  await expect(listing(page).getByRole("button", { name: "Unpublish" })).toBeDisabled();
  const questions: string[] = [];
  let stay = true;
  page.on("dialog", (dialog) => {
    questions.push(dialog.type());
    return stay ? dialog.dismiss() : dialog.accept();
  });
  const link = page.getByRole("link", { name: "Back to gems" });
  await link.click();
  await expect.poll(() => questions).toEqual(["confirm"]);
  expect(page.url()).toBe(address);
  await expect(field(page, /^Cut/)).toHaveValue("Unsaved");
  stay = false;
  await link.click();
  await expect(page).toHaveURL("/admin/gems");
});

test("a gem is duplicated as a draft", async ({ page }, info) => {
  await openGem(page, "VG-012");
  await page.getByLabel("Reference of the new gem").fill("VG-001");
  await page.getByRole("button", { name: "Duplicate as new draft" }).click();
  await expect(page.getByText(/already in use/)).toBeVisible();
  const { copy } = owned[info.project.name];
  await page.getByLabel("Reference of the new gem").fill(copy);
  await page.getByRole("button", { name: "Duplicate as new draft" }).click();
  await expect(page).not.toHaveURL(/new$/);
  await expect(page.getByText(copy, { exact: true }).first()).toBeVisible();
  await expect(listing(page)).toContainText("private draft");
});

test("the list filters and pages", async ({ page }) => {
  await page.goto("/admin/gems");
  await page.getByRole("link", { name: "Next" }).click();
  await expect(page.getByText(/^Page 2 of/)).toBeVisible();
  await page.goto("/admin/gems");
  await ready(page);
  await page.getByLabel("Category").selectOption({ label: "Demo Moonstones" });
  await page.getByRole("button", { name: "Show", exact: true }).click();
  await expect(page.getByText("4 gems", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Category").locator("option:checked")).toHaveText("Demo Moonstones");
  await page.getByRole("link", { name: "Clear search and filters" }).click();
  await expect(page.getByLabel("Category").locator("option:checked")).toHaveText("Any");
});

test("a category is added, renamed, moved and deleted", async ({ page }, info) => {
  const name = `Test ${info.project.name}`;
  page.on("dialog", (dialog) => dialog.accept());
  await page.goto("/admin/categories");
  await ready(page);
  const add = page.getByRole("region", { name: "Add a category" });
  await add.getByRole("button", { name: "Add category" }).click();
  await expect(add.getByLabel("Name")).toHaveAccessibleDescription("Enter a name");
  await expect(add.getByLabel("Web address")).toHaveAttribute("aria-invalid", "true");
  await add.getByLabel("Name").fill(name);
  await add.getByRole("button", { name: "Add category" }).click();
  await expect(page.getByText(`${name} was added.`)).toBeVisible();

  const row = (title: string) =>
    page
      .getByRole("list", { name: "Categories in display order" })
      .locator(":scope > li")
      .filter({ has: page.getByRole("heading", { name: title, exact: true }) });
  await row(name).getByRole("button", { name: /^Up/ }).click();
  await expect(page.getByText(new RegExp(`${name} is now number`))).toBeVisible();
  await row(name).getByText("Edit").click();
  await row(name).getByLabel("Name").fill(`${name} renamed`);
  await row(name).getByRole("button", { name: "Save category" }).click();
  await expect(page.getByText(`${name} renamed was saved.`)).toBeVisible();
  const renamed = row(`${name} renamed`);
  // The panel stays open after saving.
  await renamed.getByRole("button", { name: "Delete category" }).click();
  await expect(page.getByText(`${name} renamed was deleted.`)).toBeVisible();

  await row("Demo Garnets").getByText("Edit").click();
  await expect(row("Demo Garnets")).toContainText("cannot be deleted while gems use it");
  await expect(
    row("Demo Garnets").getByRole("button", { name: "Delete category" }),
  ).toHaveCount(0);
});

for (const width of [320, 768, 1440]) {
  test(`the inventory screens fit ${width} pixels`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const fits = async (name: string) => {
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const [content, window] = await page.evaluate(() => [
        document.documentElement.scrollWidth,
        document.documentElement.clientWidth,
      ]);
      expect(content, name).toBe(window);
      const heights = await page
        .locator("main select")
        .evaluateAll((all) => all.map((select) => select.getBoundingClientRect().height));
      // Hidden panels have no height.
      expect(heights.filter((height) => height > 0 && height < 44), name).toEqual([]);
    };
    for (const path of ["/admin/gems", "/admin/gems/new", "/admin/categories"]) {
      await page.goto(path);
      await fits(path.split("/").at(-1)!);
    }
    await openGem(page, "VG-001");
    await fits("editor");
    await page.goto(`${page.url()}/preview`);
    await fits("preview");
  });
}
