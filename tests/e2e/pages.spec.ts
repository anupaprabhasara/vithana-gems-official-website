import type { Page } from "@playwright/test";
import { startingContent, type ContentKey } from "@/lib/content";
import { ownerPages, sitePages, type OwnerPage } from "@/lib/site";
import { ADMIN_URL, servers } from "../setup/admin";
import { signIn } from "./sign-in";
import { expect, test } from "./test";

// The owner's pages, from private draft to public page and back. It uses the
// production build and runs after everything else, because links appear with it.

test.describe.configure({ mode: "serial" });

const set = async (key: ContentKey, draft: object, published: object | null) => {
  const body = JSON.stringify({ key, draft, published });
  await fetch(`${servers.built.control}/set-content`, { method: "POST", body });
};

const paragraph = (text: string) => ({ type: "paragraph" as const, text });
const heading = (text: string) => ({ type: "heading" as const, text });
const policy = (title: string) => ({
  title,
  blocks: ["One", "Two", "Three"].flatMap((name) => [
    heading(`Test part ${name}`),
    paragraph("Test sentence. ".repeat(60)),
  ]),
  seoDescription: `Test description of ${title}`,
});
const testimonial = {
  quote: "Test words of a buyer",
  name: "Test Buyer",
  place: "Test Town",
  visible: true,
  mayQuote: true,
  mayName: true,
  verification: "PRIVATE-PROOF",
  permission: "PRIVATE-PERMISSION",
};

/** Sample texts for tests only. The suggested drafts stand in where there are some. */
const samples: Record<OwnerPage, object> = {
  about: {
    title: "Test story",
    blocks: [paragraph("Test opening."), heading("Test chapter"), paragraph("Test chapter text.")],
  },
  buyingGuide: {},
  authenticity: {},
  faq: {},
  testimonials: {
    testimonials: [testimonial, { ...testimonial, quote: "HIDDEN-WORDS", visible: false }],
  },
  shippingReturns: policy("Test shipping"),
  privacy: policy("Test privacy"),
  terms: policy("Test terms"),
};
const values = (page: OwnerPage) => ({ ...startingContent[page], ...samples[page] });

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test("a draft has no address, no link and no trace", async ({ page, request }) => {
  for (const key of ownerPages) {
    const draft = { ...values(key), title: "DRAFT-TITLE", seoTitle: "DRAFT-SEO", seoDescription: "DRAFT-SEO" };
    await set(key, draft, null);
  }
  for (const key of ownerPages) {
    const { href } = sitePages[key];
    const answer = await request.get(href);
    expect(answer.status(), href).toBe(404);
    expect(await answer.text(), href).not.toContain("DRAFT-");
    // What the browser asks for when a link inside the site is followed.
    const inside = await request.get(href, { headers: { rsc: "1" } });
    expect(await inside.text(), href).not.toContain("DRAFT-");
    const preview = await request.get(`/admin/content/${key}/preview`);
    expect(await preview.text(), href).not.toContain("DRAFT-");
  }
  for (const address of ["/", "/contact", "/gems", "/gems/demo-blue-sapphire"]) {
    await page.goto(address);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    for (const key of ownerPages) {
      await expect(page.locator(`a[href='${sitePages[key].href}']`)).toHaveCount(0);
    }
  }
  await page.goto("/faq");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await expect(page.getByRole("banner")).toHaveCount(1);
  await expect(page).toHaveTitle("Page not found | Vithana Gems");
});

test("the owner sees what is missing and publishes a checked suggestion", async ({
  page,
  context,
}) => {
  await signIn(context);
  page.on("dialog", (dialog) => dialog.accept());
  await set("buyingGuide", startingContent.buyingGuide, null);
  await page.goto("/admin/content");
  const missing = page.getByRole("region", { name: "Before the site opens" });
  await expect(missing.getByRole("link", { name: "Buying Guide" })).toBeVisible();
  await expect(missing.getByRole("link", { name: "Testimonials" })).toHaveCount(0);
  await page.goto("/admin/content/buyingGuide");
  await expect(page.getByText("Visitors cannot open this page")).toBeVisible();
  await expect(page.getByText("This text is only a suggestion")).toBeVisible();
  await page.getByRole("link", { name: "Preview the saved draft" }).click();
  await expect(page.getByText("Sample text", { exact: true })).toBeVisible();
  await page.goto("/admin/content/buyingGuide");
  await page.waitForFunction(() => {
    const button = document.querySelector("main form button");
    return button && Object.keys(button).some((key) => key.startsWith("__react"));
  });
  const first = page.getByLabel("Text", { exact: true }).first();
  await first.fill("Checked by the owner.");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByText(/^Draft saved\. Visitors/)).toBeVisible();
  await expect(page.getByText("This text is only a suggestion")).toHaveCount(0);
  await page.getByLabel(/I have checked the preview/).check();
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByText("Published.", { exact: true })).toBeVisible();
  await page.goto("/buying-guide");
  await expect(page.getByRole("main")).toContainText("Checked by the owner.");
  await page.goto("/admin/content");
  await expect(missing.getByRole("link", { name: "Terms" })).toBeVisible();
  await expect(missing.getByRole("link", { name: "Buying Guide" })).toHaveCount(0);
});

test("every published page works, fits and links only to open pages", async ({ page, request }) => {
  test.slow();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  for (const key of ownerPages) await set(key, values(key), values(key));
  const addresses = new Set<string>();
  for (const key of ownerPages) {
    const { href, label } = sitePages[key];
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      expect((await page.goto(href))?.status(), href).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(values(key).title);
      await expect(page.getByRole("navigation", { name: "Continue with" })).toBeVisible();
      expect(await overflow(page), `${href} at ${width}`).toBe(0);
      if (process.env.PAGE_SHOTS) {
        await page.screenshot({
          path: `${process.env.PAGE_SHOTS}/${key}-${width}.png`,
          fullPage: true,
        });
      }
    }
    await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toContainText(label);
    const main = page.getByRole("navigation", { name: "Main" });
    await expect(main.getByRole("link", { name: "Buying Guide" })).toBeVisible();
    const links = await page.locator("a[href^='/']").evaluateAll((all) =>
      all.map((link) => link.getAttribute("href")!),
    );
    for (const link of links) addresses.add(link);
  }
  for (const key of ownerPages) expect(addresses).toContain(sitePages[key].href);
  for (const address of addresses) {
    expect((await request.get(address)).status(), address).toBe(200);
  }
  expect(errors).toEqual([]);
});

test("policies are dated, and long pages have a list of their headings", async ({ page }) => {
  await page.goto("/terms");
  const today = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "long",
    timeZone: "Asia/Colombo",
  }).format(new Date());
  await expect(page.getByText(`Last updated ${today}`)).toBeVisible();
  await expect(page.locator("meta[name=description]")).toHaveAttribute(
    "content",
    "Test description of Test terms",
  );
  await page.getByRole("navigation", { name: "On this page" }).getByText("Test part Two").click();
  await expect(page.getByRole("heading", { name: "Test part Two" })).toBeInViewport({ ratio: 1 });
  await page.goto("/about");
  await expect(page.getByText(/^Last updated/)).toHaveCount(0);
});

test("questions open by keyboard, and testimonials keep their notes private", async ({
  page,
  request,
}) => {
  await page.goto("/faq");
  const question = page.locator("summary").first();
  const answer = page.getByText(/^Each page shows Available, Reserved or Sold/);
  await expect(answer).toBeHidden();
  await question.focus();
  await page.keyboard.press("Enter");
  await expect(answer).toBeVisible();

  await page.goto("/testimonials");
  await expect(page.getByRole("list", { name: "Testimonials" }).getByRole("listitem")).toHaveCount(1);
  await expect(page.getByRole("main")).toContainText("Test Buyer, Test Town");
  expect(await (await request.get("/testimonials")).text()).not.toMatch(/PRIVATE-|HIDDEN-/);
  // The home page and the stones lead to what is published.
  await page.goto("/");
  await expect(page.getByRole("region", { name: "From a buyer" }).getByRole("link")).toHaveAttribute("href", "/testimonials");
  await page.goto("/gems/demo-blue-sapphire");
  await page.getByRole("navigation", { name: "Before you buy" }).getByRole("link", { name: "Authenticity" }).click();
  await expect(page).toHaveURL("/authenticity");
});

test("the contact page shows the published details beside the form", async ({ page }) => {
  await page.goto("/contact");
  await expect(page.getByRole("region", { name: "Other ways to reach us" })).toHaveCount(0);
  const brand = {
    ...startingContent.brand,
    email: "shop@example.com",
    whatsapp: "+94 77 000 0000",
    social: [
      { network: "instagram", url: "https://www.instagram.com/test", verified: true },
      { network: "facebook", url: "https://www.facebook.com/unchecked", verified: false },
    ],
  };
  await set("brand", brand, brand);
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/contact");
    const details = page.getByRole("region", { name: "Other ways to reach us" });
    await expect(details.getByRole("link")).toHaveText(["shop@example.com", "+94 77 000 0000", "Instagram"]);
    await expect(details.getByRole("link").nth(1)).toHaveAttribute("href", "https://wa.me/94770000000");
    await expect(page.getByRole("button", { name: "Send message" })).toBeVisible();
    expect(await overflow(page)).toBe(0);
    if (process.env.PAGE_SHOTS) {
      await page.screenshot({ path: `${process.env.PAGE_SHOTS}/contact-${width}.png`, fullPage: true });
    }
  }
});

test("a message from the contact page reaches the inbox", async ({ page, context }) => {
  await page.goto(`${ADMIN_URL}/contact`);
  await page.getByLabel("Your name").fill("Pages Visitor");
  await page.getByLabel("Email").fill("pages@example.com");
  await page.getByLabel("Subject").fill("A question from the contact page");
  await page.getByLabel("Message").fill("Is this page working?");
  await page.waitForFunction(() => {
    const button = document.querySelector("main form button");
    return button && Object.keys(button).some((key) => key.startsWith("__react"));
  });
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("has been received")).toBeVisible();
  await signIn(context);
  await page.goto("/admin/enquiries?kind=contact&status=new");
  await expect(page.getByRole("main")).toContainText("A question from the contact page");
});

test("a withdrawn page closes at once, also for a page already open", async ({ page, request }) => {
  await page.goto("/contact");
  await expect(page.getByRole("contentinfo").getByRole("link", { name: "Terms" })).toBeVisible();
  for (const key of ownerPages) await set(key, values(key), null);
  expect((await request.get("/terms")).status()).toBe(404);
  await page.getByRole("contentinfo").getByRole("link", { name: "Terms" }).click();
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await expect(page.getByRole("banner")).toHaveCount(1);
  await page.goto("/contact");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator("a[href='/terms']")).toHaveCount(0);
});
