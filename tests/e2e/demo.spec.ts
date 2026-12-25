import type { Page } from "@playwright/test";
import { ADMIN_URL, servers } from "../setup/admin";
import { quotationInput } from "../setup/enquiry";
import { signIn } from "./sign-in";
import { choose } from "./storefront";
import { expect, stayLocal, test } from "./test";

// The whole sale, from publishing VG-001 to refusing the next request. The
// visitor uses a phone and the seller a computer, against the production build.

const GEM = "/gems/demo-blue-sapphire";

/** Clicks are ignored until React has taken over the page. */
async function ready(page: Page) {
  await page.waitForFunction(() => {
    const field = document.querySelector("main textarea, main input:not([type=hidden])");
    return field && Object.keys(field).some((key) => key.startsWith("__react"));
  });
}

test("the first sale, from listing to sold", async ({ page: phone, browser, request }) => {
  test.setTimeout(120_000);
  const office = await browser.newContext({
    baseURL: ADMIN_URL,
    viewport: { width: 1280, height: 900 },
    isMobile: false,
    hasTouch: false,
  });
  await stayLocal(office);
  await signIn(office);
  const seller = await office.newPage();
  seller.on("dialog", (dialog) => dialog.accept());
  const id = crypto.randomUUID();
  const email = `${id}@example.com`;
  await phone.context().setExtraHTTPHeaders({ "x-forwarded-for": `demo-${id}` });
  const badge = seller
    .getByRole("navigation", { name: "Admin" })
    .getByRole("link", { name: /^Enquiries/ });
  const newCount = async () => Number(/\d+/.exec((await badge.textContent()) ?? "")?.[0] ?? 0);
  const visit = () => request.get(GEM, { maxRedirects: 0 });

  // The seller publishes VG-001 at its two prices.
  await seller.goto("/admin/gems?q=VG-001");
  await seller.getByRole("list", { name: "Gems" }).getByRole("link").click();
  // The list has fields too, so wait for the address first.
  await seller.waitForURL(/\/admin\/gems\/[0-9a-f]{24}$/);
  await ready(seller);
  const gemAddress = seller.url();
  const listing = seller.getByRole("region", { name: "Listing", exact: true });
  await listing.getByRole("button", { name: "Unpublish" }).click();
  await expect(listing).toContainText("private draft");
  expect((await visit()).status()).toBe(404);
  await seller.getByLabel(/^Price in USD/).fill("850");
  await seller.getByLabel(/^Price in LKR/).fill("265000");
  const save = seller.getByRole("button", { name: "Save changes" });
  if (await save.isEnabled()) {
    await save.click();
    await expect(seller.getByText("Saved.", { exact: true })).toBeVisible();
  }
  await listing.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(listing).toContainText("Visitors can see it");
  await seller.goto("/admin");
  await expect(seller.getByRole("link", { name: /New quotation requests/ })).toBeVisible();
  const before = await newCount();

  // The visitor offers LKR 250,000 and taps twice.
  await phone.goto(GEM);
  await expect(phone.getByRole("article").first()).toContainText("USD 850.00");
  await choose(phone, "LKR");
  await expect(phone.getByRole("article").first()).toContainText("LKR 265,000.00");
  await phone.getByRole("button", { name: "Request a quotation" }).click();
  await phone.getByLabel("Full name").fill("Demo Visitor");
  await phone.getByLabel("Email", { exact: true }).fill(email);
  await phone.getByLabel("Country", { exact: true }).selectOption({ label: "Sri Lanka" });
  await phone.getByLabel("How should we reply?").selectOption("whatsapp");
  await phone.getByLabel("Phone or WhatsApp number").fill("077 123 4567".replace("0", "+94 "));
  await phone.getByLabel("Your offer in LKR").fill("250,000");
  await phone.getByRole("button", { name: "Send request" }).evaluate((button: HTMLElement) => {
    button.click();
    button.click();
  });
  const receipt = phone.getByRole("status").filter({ hasText: "has been received" });
  await expect(receipt).toBeVisible();
  const saved = await (
    await fetch(`${servers.built.control}/enquiries/${encodeURIComponent(email)}`)
  ).json();
  expect(saved).toHaveLength(1);
  const { reference } = saved[0];
  await expect(receipt).toContainText(reference);

  // One new item, announced on whatever page the seller opens next.
  await seller.getByRole("link", { name: "Categories" }).click();
  await expect.poll(newCount).toBe(before + 1);
  await badge.click();
  await expect(seller.getByRole("heading", { level: 1 })).toHaveText("Enquiries");
  await seller.goto(`/admin/enquiries?status=new&q=${reference}`);
  const rows = seller.getByRole("list", { name: "Enquiries" }).getByRole("listitem");
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText("Offer LKR 250,000.00, listed at LKR 265,000.00");

  // A new price does not reach the request.
  await seller.goto(gemAddress);
  await ready(seller);
  await seller.getByLabel(/^Price in LKR/).fill("280000");
  await save.click();
  await expect(seller.getByText("Saved.", { exact: true })).toBeVisible();
  await seller.goto(`/admin/enquiries/${reference}`);
  await ready(seller);
  const fact = (label: string) =>
    seller
      .getByRole("term")
      .filter({ hasText: label })
      .locator("..")
      .getByRole("definition");
  const amountsKept = async () => {
    await expect(fact("Listed price when asked")).toHaveText("LKR 265,000.00");
    await expect(fact("Offer")).toHaveText("LKR 250,000.00");
  };
  await amountsKept();
  const stone = seller.getByRole("region", { name: "The stone today" });
  await expect(stone).toContainText("Now listed at LKR 280,000.00");

  // The links open the seller's own apps. They are not followed here.
  const contact = seller.getByRole("region", { name: "Contact" });
  await expect(contact.getByRole("link").first()).toHaveAttribute(
    "href",
    new RegExp(`^https://wa\\.me/94771234567\\?text=.*${reference}`),
  );
  await expect(contact.getByRole("link", { name: "Write an email" })).toHaveAttribute(
    "href",
    new RegExp(`^mailto:${email}\\?subject=.*${reference}`),
  );
  await expect(contact.getByRole("link", { name: "Call" })).toHaveAttribute(
    "href",
    "tel:+94771234567",
  );

  // The seller works on it.
  const status = seller.getByRole("region", { name: "Status" });
  await status.getByRole("button", { name: "Mark as contacted" }).click();
  await expect(status.getByRole("status")).toHaveText("Contacted");
  await expect.poll(newCount).toBe(before);
  await seller.getByLabel("New note").fill("Agreed by phone.");
  await seller.getByRole("button", { name: "Add note" }).click();
  await expect(seller.getByRole("list", { name: "Notes" })).toContainText("Agreed by phone.");
  const followUp = seller.getByRole("region", { name: "Next follow-up" });
  const today = (await followUp.getByLabel("Follow up on").getAttribute("min"))!;
  await followUp.getByLabel("Follow up on").fill(today);
  await followUp.getByRole("button", { name: "Save date" }).click();
  await expect(followUp.getByRole("status")).toContainText("(due)");
  await seller.goto("/admin");
  await seller.getByRole("link", { name: /Quotation follow-ups due/ }).click();
  await seller
    .getByRole("list", { name: "Enquiries" })
    .getByRole("link", { name: reference })
    .click();
  await seller.waitForURL(`**/${reference}`);
  await ready(seller);

  // Won and sold are two separate steps.
  await status.getByRole("button", { name: "Mark as won" }).click();
  await expect(status.getByRole("status")).toHaveText("Won");
  await expect(followUp.getByRole("status")).toHaveText("None planned");
  await expect(stone.getByRole("status")).toHaveText("Available");
  await stone.getByRole("button", { name: "Mark VG-001 as sold" }).click();
  await expect(stone.getByRole("status")).toHaveText("Sold");
  await expect(stone.getByRole("button")).toHaveCount(0);
  await expect(seller.getByRole("list", { name: "History" }).getByRole("listitem")).toHaveText([
    /^Received/,
    /^New to Contacted/,
    /^Contacted to Won/,
  ]);
  await amountsKept();

  // The page stays, the form is gone and the server refuses another request.
  expect((await visit()).status()).toBe(200);
  await phone.goto(GEM);
  await expect(phone.getByText("This gemstone has been sold")).toBeVisible();
  await expect(phone.getByRole("button", { name: "Request a quotation" })).toHaveCount(0);
  const refused = await phone.request.post("/api/quotations", {
    headers: { origin: ADMIN_URL },
    data: quotationInput({ currency: "LKR", seenPriceMinor: 28_000_000, email }),
  });
  expect(refused.status()).toBe(409);
  expect(await refused.json()).toMatchObject({ ok: false, code: "unavailable" });

  // A general message has a view and states of its own.
  await phone.goto("/contact");
  await phone.getByLabel("Your name").fill("Demo Visitor");
  await phone.getByLabel("Email").fill(email);
  await phone.getByLabel("Subject").fill("Demo question");
  await phone.getByLabel("Message").fill("When are you open?");
  await phone.getByRole("button", { name: "Send message" }).click();
  await expect(phone.getByRole("status")).toContainText(/M-[2-9B-Z]{4}-[2-9B-Z]{4}/);
  await seller.goto("/admin");
  await seller.getByRole("link", { name: /New messages/ }).click();
  const message = seller
    .getByRole("list", { name: "Enquiries" })
    .getByRole("listitem")
    .filter({ hasText: "Demo question" });
  await expect(message).toHaveCount(1);
  await message.getByRole("link").click();
  await seller.waitForURL(/\/M-[^/]+$/);
  await ready(seller);
  await expect(seller.getByText("When are you open?")).toBeVisible();
  await expect(stone).toHaveCount(0);
  await status.getByRole("button", { name: "Mark as replied" }).click();
  await status.getByRole("button", { name: "Mark as closed" }).click();
  await expect(status.getByRole("status")).toHaveText("Closed");

  // Nobody else may read any of it.
  for (const path of ["/api/admin/enquiries/new", `/admin/enquiries/${reference}`]) {
    const answer = await request.get(path);
    expect(await answer.text(), path).not.toMatch(new RegExp(`${email}|"count"`));
    expect(answer.headers()["cache-control"], path).toMatch(/no-store/);
  }
  for (const width of [320, 768, 1280]) {
    await seller.setViewportSize({ width, height: 900 });
    for (const path of ["/admin", "/admin/enquiries", `/admin/enquiries/${reference}`]) {
      await seller.goto(path);
      await expect(seller.getByRole("heading", { level: 1 })).toBeVisible();
      const spare = await seller.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(spare, `${path} at ${width}`).toBe(0);
      if (process.env.DEMO_SHOTS) {
        const name = path.split("/").length;
        await seller.screenshot({
          path: `${process.env.DEMO_SHOTS}/${name}-${width}.png`,
          fullPage: true,
        });
      }
    }
  }
  await office.close();
});
