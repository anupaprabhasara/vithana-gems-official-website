import type { APIResponse, Page } from "@playwright/test";
import { ADMIN_URL, servers, TEST_PASSWORD } from "../setup/admin";
import { signIn } from "./sign-in";
import { expect, test } from "./test";

async function expectNoRecords(page: Page) {
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Administrator sign-in");
  await expect(page.getByRole("navigation", { name: "Admin" })).toHaveCount(0);
  await expect(page.getByText("Stock", { exact: true })).toHaveCount(0);
}

test("the administrator sees live stock counts", async ({ context, page }) => {
  await signIn(context);
  await page.goto("/admin");
  await expect(page).toHaveTitle("Overview | Vithana Gems admin");
  for (const [label, count] of [
    ["Available", "28"],
    ["Reserved", "1"],
    ["Sold", "1"],
    ["Drafts", "1"],
  ]) {
    const stock = page.getByRole("region", { name: "Stock" });
    await expect(stock.getByRole("link", { name: label })).toHaveText(`${count} ${label}`);
  }
  await expect(
    page.getByRole("navigation", { name: "Admin" }).getByRole("link", { name: "Overview" }),
  ).toHaveAttribute("aria-current", "page");
  await page.goto("/admin/sign-in");
  await expect(page).toHaveURL("/admin");
});

for (const width of [320, 768, 1440]) {
  test(`the admin area fits ${width} pixels`, async ({ context, page }) => {
    await signIn(context);
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/admin");
    await expect(page.getByRole("link", { name: "Available" })).toBeVisible();
    const { scrollWidth, clientWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(scrollWidth).toBe(clientWidth);
  });
}

test("a photograph reaches visitors, resized, from the production build", async ({ page }) => {
  await page.goto("/gems/demo-blue-sapphire");
  const photo = page.getByRole("main").getByRole("img").first();
  await expect(photo).toHaveAttribute("src", /_next\/image\?url=%2Fphotos%2F/);
  await expect
    .poll(() => photo.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0);
  // Only photographs may pass through the resizer, which keeps copies.
  const report = encodeURIComponent("/api/gems/demo-blue-sapphire/report");
  const resized = await page.request.get(`/_next/image?url=${report}&w=640&q=75`);
  expect(resized.status()).toBe(400);
});

test("a visitor without a session is sent to sign in", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL("/admin/sign-in");
  await expectNoRecords(page);
});

test("the administrator signs in with password and code, then out", async ({
  page,
  context,
}) => {
  test.setTimeout(60_000);
  const code = async () => (await fetch(`${servers.built.control}/code`)).text();
  await context.setExtraHTTPHeaders({ "x-forwarded-for": `test-${crypto.randomUUID()}` });
  await page.goto("/admin/sign-in");
  const submit = async (password: string, digits: string) => {
    await page.getByLabel("Password").fill(password);
    await page.getByLabel("Authenticator code").fill(digits);
    await page.getByRole("button", { name: "Sign in" }).click();
  };
  const refused = async () => {
    // The form is emptied once the answer is there.
    await expect(page.getByLabel("Password")).toHaveValue("");
    await expect(page.getByRole("main").getByRole("alert")).toContainText("not correct");
  };
  await submit("not the password", "123456");
  await refused();
  await submit(TEST_PASSWORD, "12345");
  await refused();
  await expectNoRecords(page);
  expect(await context.cookies()).toEqual([]);

  await submit(TEST_PASSWORD, await code());
  await expect(page).toHaveURL("/admin");
  await expect(page.getByRole("link", { name: "Available" })).toBeVisible();
  const [cookie] = await context.cookies();
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: "Lax" });
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/admin/sign-in");
  expect(await context.cookies()).toEqual([]);
  // The old cookie is worthless even if somebody kept it.
  await context.addCookies([cookie]);
  await expectRefused(await context.request.get("/admin"));
});

/** Reads the raw response: nothing private may be in it, even unseen. */
async function expectRefused(response: APIResponse) {
  const body = await response.text();
  expect(body).toContain("/admin/sign-in");
  expect(body).not.toMatch(/id="stock"|Available|Reserved|Counting gems/);
}

for (const [name, change] of [
  ["an expired session", { expiresAt: new Date(Date.now() - 1000) }],
  ["a session that was signed out", { endedAt: new Date() }],
  ["a session from before the password changed", { credentials: "old" }],
] as const) {
  test(`${name} is refused`, async ({ context }) => {
    await signIn(context, change);
    await expectRefused(await context.request.get("/admin"));
  });
}

test("made-up cookies and request data do not open the admin area", async ({
  context,
  request,
}) => {
  await context.addCookies([
    { name: "vithana_admin", value: "a".repeat(43), url: ADMIN_URL },
  ]);
  await expectRefused(await context.request.get("/admin"));
  const response = await request.get("/admin?admin=true&bypass=1", {
    headers: {
      "x-middleware-subrequest": "src/proxy:src/proxy:src/proxy:src/proxy:src/proxy",
    },
  });
  await expectRefused(response);
});

test("private responses are neither cached nor indexed", async ({ context }) => {
  await signIn(context);
  for (const headers of [{}, { rsc: "1" }] as Record<string, string>[]) {
    const response = await context.request.get("/admin", { headers });
    expect(response.status()).toBe(200);
    expect(response.headers()["cache-control"]).toMatch(/private.*no-store|no-store.*private/);
    expect(response.headers()["x-robots-tag"]).toBe("noindex, nofollow");
  }
});

test("the storefront stays anonymous", async ({ context, page }) => {
  const outside: string[] = [];
  page.on("request", (request) => {
    if (!request.url().startsWith(ADMIN_URL)) outside.push(request.url());
  });
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await page.content()).not.toMatch(/\/admin/i);
  expect(outside).toEqual([]);
  expect(await context.cookies()).toEqual([]);
});

test("no editor takes text before it can record it", async ({ page, context }) => {
  await signIn(context);
  await page.goto("/admin/gems?q=VG-012");
  const gem = await page.getByRole("list", { name: "Gems" }).getByRole("link").getAttribute("href");
  const addresses = [gem!, `${gem}/photos`, "/admin/gems/new", "/admin/categories", "/admin/content/home", "/admin/media", "/admin/settings"];
  // As on a slow connection: the page is there, its scripts are not.
  const scripts = /\/_next\/static\/.*\.js/;
  await context.route(scripts, (route) => route.abort());
  const slow = await context.newPage();
  const fields = slow.getByRole("main").locator("input, select, textarea");
  for (const address of addresses) {
    await slow.goto(address);
    await expect(fields.first(), address).toBeAttached();
    expect(await fields.and(slow.locator(":enabled")).count(), address).toBe(0);
  }
  await context.unroute(scripts);
  await slow.goto(gem!);
  await slow.getByLabel(/^Price in USD/).first().fill("801.00");
  await expect(slow.getByText("Not saved yet.", { exact: true })).toBeVisible();
});
