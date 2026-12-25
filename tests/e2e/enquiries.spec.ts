import type { Page, TestInfo } from "@playwright/test";
import { suggestSlug } from "@/lib/gem-form";
import { ADMIN_URL, servers } from "../setup/admin";
import { signIn } from "./sign-in";
import { choose, ownStone, ready } from "./storefront";
import { expect, test } from "./test";

// Runs against the production build.
const stones = {
  changed: {
    chromium: ["VG-025", "Demo Light blue Aquamarine"],
    webkit: ["VG-027", "Demo Yellow Heliodor"],
    firefox: ["VG-018", "Demo Green Garnet"],
    android: ["VG-020", "Demo Red Spinel"],
  },
  sold: {
    chromium: ["VG-026", "Demo Green Emerald"],
    webkit: ["VG-028", "Demo Peach Morganite"],
    firefox: ["VG-019", "Demo Brownish orange Garnet"],
    android: ["VG-021", "Demo Pink Spinel"],
  },
};

function stoneFor(kind: "changed" | "sold", info: TestInfo) {
  const [reference, name] = ownStone(info, stones[kind]);
  return { reference, address: `/gems/${suggestSlug(name, reference)}` };
}

const changeGem = (reference: string, change: object) =>
  fetch(`${servers.built.control}/change-gem`, {
    method: "POST",
    body: JSON.stringify({ reference, ...change }),
  });
const savedFor = async (email: string) =>
  (await fetch(`${servers.built.control}/enquiries/${encodeURIComponent(email)}`)).json();

/** A mailbox and a network address that no other test uses. */
let email = "";
test.beforeEach(async ({ context }) => {
  const id = crypto.randomUUID();
  email = `${id}@example.com`;
  await context.setExtraHTTPHeaders({ "x-forwarded-for": `test-${id}` });
});

async function openForm(page: Page, address: string) {
  await page.goto(address);
  await ready(page);
  await page.getByRole("button", { name: "Request a quotation" }).click();
  await expect(page.getByRole("heading", { name: "Request a quotation" })).toBeFocused();
  return page.getByRole("form", { name: "Request a quotation" });
}

async function fill(page: Page) {
  await page.getByLabel("Full name").fill("Test Visitor");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Country", { exact: true }).selectOption({ label: "Sri Lanka" });
  await page.getByLabel("How should we reply?").selectOption("whatsapp");
  await page.getByLabel("Phone or WhatsApp number").fill("+94 (0)77 123 4567");
  await page.getByLabel("Message").fill("Is a video possible?");
}

test("a visitor asks for a quotation in rupees and clicks twice", async ({ page }) => {
  await page.goto("/gems/demo-blue-sapphire");
  await choose(page, "LKR");
  await page.getByRole("button", { name: "Request a quotation" }).click();
  const form = page.getByRole("form", { name: "Request a quotation" });
  await expect(form).toContainText("VG-001");
  await expect(form).toContainText("Demo Blue Sapphire");
  await expect(form).toContainText("Listed at LKR 265,000.00");
  await expect(form).toContainText("does not hold or reserve the stone");

  await fill(page);
  await page.getByLabel("Your offer in LKR").fill("250,000");
  await page.getByRole("button", { name: "Send request" }).evaluate((button: HTMLElement) => {
    button.click();
    button.click();
  });
  const receipt = page.getByRole("status").filter({ hasText: "has been received" });
  await expect(receipt).toContainText(/Q-[2-9B-Z]{4}-[2-9B-Z]{4}/);
  await expect(form).toHaveCount(0);

  const records = await savedFor(email);
  expect(records).toHaveLength(1);
  await expect(receipt).toContainText(records[0].reference);
  expect(records[0]).toMatchObject({
    phone: "+94771234567",
    contactMethod: "whatsapp",
    quote: { currency: "LKR", listedMinor: 26_500_000, offerMinor: 25_000_000 },
  });
  await page.reload();
  await expect(page.getByRole("article").first()).toContainText("Available");
});

test("the seller finds the request in the private list", async ({ page, context }) => {
  await openForm(page, "/gems/demo-blue-sapphire");
  await fill(page);
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(page.getByText("has been received")).toBeVisible();
  const [{ reference }] = await savedFor(email);

  // Its address is closed to everyone else.
  await page.goto(`/admin/enquiries/${reference}`);
  await expect(page).toHaveURL("/admin/sign-in");
  expect(await page.content()).not.toContain(email);

  await signIn(context);
  await page.goto("/admin/enquiries");
  await page.getByRole("link", { name: reference }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(reference);
  await expect(page.getByText(email)).toBeVisible();
  await expect(page.getByText("Is a video possible?")).toBeVisible();
  expect((await context.request.get("/admin/enquiries/Q-2222-2222")).status()).not.toBe(500);
});

test("mistakes are marked, and the first one gets the focus", async ({ page }) => {
  const form = await openForm(page, "/gems/demo-blue-sapphire");
  await page.getByLabel("Phone or WhatsApp number").fill("077 123 4567");
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(form.getByRole("alert")).toContainText("Please check the form");
  const name = page.getByLabel("Full name");
  await expect(name).toBeFocused();
  await expect(name).toHaveAccessibleDescription("Enter your name.");
  await expect(page.getByLabel("Phone or WhatsApp number")).toHaveAccessibleDescription(
    /country code.*Enter the full number/,
  );
  await name.fill("Test Visitor");
  await expect(name).not.toHaveAttribute("aria-invalid");
  await expect(name).toBeFocused();
  expect(await savedFor(email)).toHaveLength(0);
});

test("changing currency clears the offer and keeps the rest", async ({ page }) => {
  const form = await openForm(page, "/gems/demo-blue-sapphire");
  await fill(page);
  await page.getByLabel("Your offer in USD").fill("800");
  await choose(page, "LKR");
  await expect(page.getByLabel("Your offer in LKR")).toHaveValue("");
  await expect(form.getByRole("status")).toContainText("Your offer of USD 800 was cleared");
  await expect(form).toContainText("Listed at LKR 265,000.00");
  await expect(page.getByLabel("Full name")).toHaveValue("Test Visitor");
  await expect(page.getByLabel("Message")).toHaveValue("Is a video possible?");
});

test("a new price needs a second look before anything is sent", async ({ page }, info) => {
  const { reference, address } = stoneFor("changed", info);
  const form = await openForm(page, address);
  await fill(page);
  await page.getByLabel("Your offer in USD").fill("100");
  await changeGem(reference, { priceUsdMinor: 12_345 });
  const send = page.getByRole("button", { name: "Send request" });
  await send.click();
  await expect(form.getByRole("status")).toContainText("The listed price is now USD 123.45");
  await expect(form.getByRole("status")).toContainText("Your offer of USD 100 was cleared");
  await expect(form).toContainText("Listed at USD 123.45");
  await expect(page.getByLabel("Your offer in USD")).toHaveValue("");
  await expect(page.getByLabel("Message")).toHaveValue("Is a video possible?");
  expect(await savedFor(email)).toHaveLength(0);

  await send.click();
  await expect(page.getByText("has been received")).toBeVisible();
  expect(await savedFor(email)).toMatchObject([
    { quote: { listedMinor: 12_345, offerMinor: null } },
  ]);
});

test("a stone sold meanwhile is refused without losing the text", async ({ page }, info) => {
  const { reference, address } = stoneFor("sold", info);
  const form = await openForm(page, address);
  await fill(page);
  await changeGem(reference, { stock: "sold" });
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(form.getByRole("alert")).toContainText("no longer available");
  await expect(page.getByText("This gemstone has been sold")).toBeVisible();
  await expect(page.getByRole("button", { name: "Send request" })).toBeDisabled();
  await expect(page.getByLabel("Message")).toHaveValue("Is a video possible?");
  expect(await savedFor(email)).toHaveLength(0);

  await page.reload();
  await expect(page.getByText("This gemstone has been sold")).toBeVisible();
  await expect(page.getByRole("button", { name: "Request a quotation" })).toHaveCount(0);
});

test("a lost answer can be asked for again without a second record", async ({ page }) => {
  await openForm(page, "/gems/demo-blue-sapphire");
  await fill(page);
  await page.route(
    "**/api/quotations",
    async (route) => {
      await route.fetch();
      await route.abort();
    },
    { times: 1 },
  );
  const send = page.getByRole("button", { name: "Send request" });
  await send.click();
  await expect(page.getByRole("form").getByRole("alert")).toContainText(
    "They will not be recorded twice",
  );
  await expect.poll(async () => (await savedFor(email)).length).toBe(1);
  await send.click();
  await expect(page.getByText("has been received")).toBeVisible();
  const records = await savedFor(email);
  expect(records).toHaveLength(1);
  await expect(page.getByRole("article").first()).toContainText(records[0].reference);
});

test("a general message needs no stone and no phone number", async ({ page }) => {
  await page.goto("/contact");
  await page.getByLabel("Your name").fill("Test Visitor");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Subject").fill("A question");
  await page.getByLabel("Message").fill("Do you post abroad?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("status")).toContainText(/M-[2-9B-Z]{4}-[2-9B-Z]{4}/);
  expect(await savedFor(email)).toMatchObject([{ kind: "contact", subject: "A question" }]);
});

test("other sites cannot post to the forms", async ({ request }) => {
  for (const address of ["/api/contact", "/api/quotations"]) {
    const headers = { origin: "https://evil.example" };
    const response = await request.post(address, { data: {}, headers });
    expect(response.status(), address).toBe(403);
    expect((await request.get(address)).status(), address).toBe(405);
  }
});

for (const width of [320, 1440]) {
  test(`the open form fits ${width} pixels`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const fits = () =>
      page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
    await openForm(page, "/gems/demo-blue-sapphire");
    await page.getByRole("button", { name: "Send request" }).click();
    expect(await fits()).toBe(0);
    await page.goto(`${ADMIN_URL}/contact`);
    await expect(page.getByRole("button", { name: "Send message" })).toBeEnabled();
    expect(await fits()).toBe(0);
  });
}
