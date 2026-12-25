import type { Page } from "@playwright/test";
import { ADMIN_URL, servers } from "../setup/admin";
import { signIn } from "./sign-in";
import { expect, stayLocal, test } from "./test";

// The owner changes texts and settings while a visitor looks at the site. It
// uses the production build and runs last, because it changes the whole shop.

/** Clicks are ignored until React has taken over the page. */
const ready = (page: Page) =>
  page.waitForFunction(() => {
    const button = document.querySelector("main form button");
    return button && Object.keys(button).some((key) => key.startsWith("__react"));
  }, undefined, { timeout: 10_000 });

// One at a time, but a failure does not stop the others.
test.describe.configure({ mode: "default" });
test.beforeEach(async ({ context, page }) => {
  await signIn(context);
  page.on("dialog", (dialog) => dialog.accept());
});

async function open(page: Page, path: string) {
  await page.goto(path);
  await ready(page);
}
async function publish(page: Page) {
  await page.getByLabel(/I have checked the preview/).check();
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByText("Published.", { exact: true })).toBeVisible();
}
async function saveDraft(page: Page) {
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByText(/^Draft saved\. Visitors/)).toBeVisible();
}

test("a page goes from draft to visitors, back, and away", async ({ page, browser }) => {
  const guest = await browser.newContext({ baseURL: ADMIN_URL });
  await stayLocal(guest);
  const visitor = await guest.newPage();
  const seen = async () => {
    await visitor.goto("/contact");
    const heading = visitor.getByRole("heading", { level: 1 });
    await expect(heading).toBeVisible();
    return heading.textContent();
  };
  expect(await seen()).toBe("Contact");

  await open(page, "/admin/content/contact");
  await page.getByLabel("Title", { exact: true }).fill("Write to us");
  await page.getByLabel("Search title").fill("Questions for the seller");
  await page.getByRole("button", { name: "Add heading" }).click();
  await page.getByLabel("Heading", { exact: true }).fill("Test heading");
  await page.getByRole("button", { name: "Up : move section 3" }).click();
  await saveDraft(page);
  expect(await seen()).toBe("Contact");

  // The preview is for the administrator only.
  await page.getByRole("link", { name: "Preview the saved draft" }).click();
  const preview = page.getByRole("region", { name: "Preview" });
  await expect(preview).toContainText("Write to us");
  const refused = await guest.request.get(page.url());
  expect(await refused.text()).not.toMatch(/Write to us|Test heading/);
  expect(refused.headers()["x-robots-tag"]).toBe("noindex, nofollow");
  await page.getByRole("link", { name: "Back to editing" }).click();
  await ready(page);

  await publish(page);
  expect(await seen()).toBe("Write to us");
  await expect(visitor).toHaveTitle("Questions for the seller | Vithana Gems");
  await expect(visitor.getByRole("heading", { name: "Test heading" })).toBeVisible();

  await page.getByLabel("Title", { exact: true }).fill("A mistake");
  await saveDraft(page);
  await publish(page);
  expect(await seen()).toBe("A mistake");
  await page.getByRole("button", { name: "Restore version 2" }).click();
  await expect(page.getByText(/Version 2 is now the draft/)).toBeVisible();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue("Write to us");
  await publish(page);
  expect(await seen()).toBe("Write to us");

  await page.getByRole("button", { name: "Withdraw" }).click();
  await expect(page.getByText("Withdrawn.", { exact: true })).toBeVisible();
  expect(await seen()).toBe("Contact");
  await guest.close();
});

test("two open editors do not overwrite each other", async ({ page, context }) => {
  await open(page, "/admin/content/about");
  const other = await context.newPage();
  await open(other, "/admin/content/about");
  await other.getByLabel("Title", { exact: true }).fill("First editor");
  await saveDraft(other);

  await page.getByLabel("Search title").fill("Second editor");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "changed elsewhere" })).toContainText(
    "Changed by you: Search title",
  );
  await page.getByRole("button", { name: "Keep my changes" }).click();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue("First editor");
  await expect(page.getByLabel("Search title")).toHaveValue("Second editor");
  await saveDraft(page);
});

test("markup is refused beside its field and nothing is lost", async ({ page }) => {
  await open(page, "/admin/content/privacy");
  await page.getByRole("button", { name: "Add text" }).click();
  const text = page.getByLabel("Text", { exact: true });
  await text.fill("<script>alert(1)</script>");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(text).toHaveAttribute("aria-invalid", "true");
  await expect(text).toBeFocused();
  await expect(page.locator("form")).toContainText("Markup is not accepted");
  await expect(text).toHaveValue("<script>alert(1)</script>");
});

test("navigation, footer and banners change for visitors", async ({ page }) => {
  await open(page, "/admin/content/navigation");
  await page.getByLabel("Words of the link").first().fill("Our stones");
  await saveDraft(page);
  await publish(page);
  await open(page, "/admin/content/brand");
  await page.getByLabel("Tagline").fill("A tagline for a test.");
  await saveDraft(page);
  await publish(page);
  await open(page, "/admin/content/banners");
  await page.getByRole("button", { name: "Add banner" }).click();
  await page.getByLabel("Heading", { exact: true }).fill("Test banner");
  await page.getByLabel("Photograph").selectOption({ index: 1 });
  await page.getByLabel("Words of the link").fill("Read more");
  await page.getByLabel("Where it leads").fill("/faq");
  await saveDraft(page);
  await publish(page);

  await page.goto("/");
  const main = page.getByRole("navigation", { name: "Main" });
  await expect(main.getByRole("link", { name: "Our stones" })).toHaveAttribute("href", "/gems");
  await expect(page.getByRole("contentinfo")).toContainText("A tagline for a test.");
  const banner = page.getByRole("list", { name: "Highlights" });
  await expect(banner).toContainText("Test banner");
  await expect(banner.getByRole("img")).toHaveCount(1);
  // The FAQ page does not exist yet, so its link is left out.
  await expect(banner.getByRole("link")).toHaveCount(0);

  await open(page, "/admin/content/banners");
  await page.getByRole("button", { name: "Withdraw" }).click();
  await expect(page.getByText("Withdrawn.", { exact: true })).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText("Test banner")).toHaveCount(0);
});

test("the home page follows its banners and the stock", async ({ page, request }) => {
  const change = (reference: string, change: object) =>
    request.post(`${servers.built.control}/change-gem`, { data: { reference, ...change } });
  // Earlier tests have sold some of the featured stones.
  for (const gem of ["VG-008", "VG-017", "VG-026"]) await change(gem, { stock: "available" });
  const banner = page.getByRole("list", { name: "Highlights" });
  await open(page, "/admin/content/banners");
  await page.getByRole("button", { name: "Remove" }).first().click();
  await page.getByRole("button", { name: "Add banner" }).click();
  await page.getByLabel("Heading", { exact: true }).fill("One stone");
  await page.getByLabel("Words of the link").fill("See the stone");
  await page.getByLabel("Where it leads").fill("/gems/demo-tied-price");
  await saveDraft(page);
  await publish(page);

  await page.goto("/");
  await banner.getByRole("link", { name: "See the stone" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Demo Tied Price");
  await change("VG-002", { publication: "draft" });
  await page.goto("/");
  await expect(banner).toContainText("One stone");
  await expect(banner.getByRole("link")).toHaveCount(0);
  await change("VG-002", { publication: "published" });

  const featured = page.getByRole("region", { name: "Featured gemstones" });
  const card = featured.getByRole("article").first();
  const reference = /VG-\d+/.exec((await card.textContent())!)![0];
  await change(reference, { stock: "sold" });
  await page.reload();
  await expect(featured.getByRole("article").first()).toBeVisible();
  await expect(featured).not.toContainText(reference);
  // The stone beside the headline gives way as well.
  const lead = page.getByRole("main").getByText(/^Shown here:/);
  const shown = /VG-\d+/.exec((await lead.textContent())!)![0];
  await change(shown, { stock: "reserved" });
  await page.reload();
  await expect(lead).toBeVisible();
  await expect(lead).not.toContainText(shown);
  await change(reference, { stock: "available" });
  await change(shown, { stock: "available" });

  await open(page, "/admin/content/banners");
  await page.getByRole("button", { name: "Withdraw" }).click();
  await expect(page.getByText("Withdrawn.", { exact: true })).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(banner).toHaveCount(0);
});

test("each setting changes what visitors see", async ({ page, browser }) => {
  const visit = async (currency?: string) => {
    const guest = await browser.newContext({ baseURL: ADMIN_URL });
    await stayLocal(guest);
    if (currency) await guest.addCookies([{ name: "currency", value: currency, url: ADMIN_URL }]);
    return guest;
  };
  const newcomer = await visit();
  const returning = await visit("USD");
  await open(page, "/admin/settings");
  await page.getByLabel("First currency shown").selectOption("LKR");
  await page.getByLabel("Price of sold gems").selectOption("hide");
  await page.getByLabel(/^Phone or WhatsApp number/).selectOption("optional-for-email-reply");
  await page.getByLabel("Product range").selectOption("approved-categories");
  await page.locator("[name=defaultCurrencyConfirmed]").check();
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Settings saved. They are in use now.")).toBeVisible();
  await expect(page.getByText(/^Confirmed by the owner on /)).toHaveCount(1);
  await page.reload();
  await expect(page.getByLabel("Product range")).toHaveValue("approved-categories");

  for (const [guest, code] of [[newcomer, "LKR"], [returning, "USD"]] as const) {
    const visitor = await guest.newPage();
    await visitor.goto("/gems/demo-tied-price");
    await expect(visitor.getByRole("article").first()).toContainText(code === "LKR" ? "LKR 265,000.00" : "USD 850.00");
    await expect(visitor.getByRole("button", { name: code, exact: true }).first()).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  }
  const visitor = await newcomer.newPage();
  await visitor.goto("/gems/demo-tied-price");
  await visitor.getByRole("button", { name: "Request a quotation" }).click();
  await visitor.getByLabel("How should we reply?").selectOption("email");
  await expect(visitor.getByLabel(/^Phone or WhatsApp number/)).not.toHaveAttribute("required");
  // A hidden price is not in the page at all, not even unseen.
  const sold = await (await newcomer.request.get("/gems/demo-sold")).text();
  expect(sold).toContain("Price not shown");
  expect(sold).not.toMatch(/31,000\.50|3100050|99\.99|9999/);
  await newcomer.close();
  await returning.close();
});

for (const width of [320, 768, 1280]) {
  test(`the content and settings screens fit ${width} pixels`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of [
      "/admin/content",
      "/admin/content/navigation",
      "/admin/content/testimonials",
      "/admin/content/contact",
      "/admin/settings",
      "/",
    ]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const spare = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(spare, `${path} at ${width}`).toBe(0);
      if (process.env.CONTENT_SHOTS) {
        const name = path.replaceAll("/", "_");
        await page.screenshot({
          path: `${process.env.CONTENT_SHOTS}/${name}-${width}.png`,
          fullPage: true,
        });
      }
    }
  });
}
