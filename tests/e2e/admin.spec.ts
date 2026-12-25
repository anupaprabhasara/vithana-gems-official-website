import type { APIResponse, BrowserContext, Page } from "@playwright/test";
import { ADMIN_ID, ADMIN_URL, ISSUER, KEY_SERVER_URL } from "../setup/admin";
import { expect, test } from "./test";

/** Gives the browser a session signed by the test key server. */
async function signIn(context: BrowserContext, change: Record<string, unknown> = {}) {
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    v: 2,
    iss: ISSUER,
    azp: ADMIN_URL,
    sid: "sess_test",
    sub: ADMIN_ID,
    sts: "active",
    fva: [1, 1],
    iat: now - 10,
    nbf: now - 20,
    exp: now + 600,
    ...change,
  };
  const response = await fetch(`${KEY_SERVER_URL}/sign`, {
    method: "POST",
    body: JSON.stringify(claims),
  });
  const token = await response.text();
  await context.addCookies([
    { name: "__session", value: token, url: ADMIN_URL },
    { name: "__client_uat", value: String(now - 7200), url: ADMIN_URL },
  ]);
}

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
    ["Available", "3"],
    ["Reserved", "1"],
    ["Sold", "1"],
    ["Drafts", "1"],
  ]) {
    const term = page.getByRole("term").filter({ hasText: label });
    await expect(term.locator("..").getByRole("definition")).toHaveText(count);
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
    await expect(page.getByText("Available")).toBeVisible();
    const { scrollWidth, clientWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(scrollWidth).toBe(clientWidth);
  });
}

test("a visitor without a session is sent to sign in", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL("/admin/sign-in");
  await expectNoRecords(page);
});

test("another account is refused", async ({ context, page }) => {
  await signIn(context, { sub: "user_someoneElse" });
  await page.goto("/admin");
  await expectNoRecords(page);
  await expect(page.getByText("This account has no access")).toBeVisible();
});

test("a password alone is refused", async ({ context, page }) => {
  await signIn(context, { fva: [1, -1] });
  await page.goto("/admin");
  await expectNoRecords(page);
  await expect(page.getByText("A second sign-in step is required")).toBeVisible();
});

test("a session waiting for MFA setup is refused", async ({ context, page }) => {
  await signIn(context, { sts: "pending" });
  await page.goto("/admin");
  await expect(page).toHaveURL("/admin/sign-in");
  await expectNoRecords(page);
});

/** Reads the raw response: nothing private may be in it, even unseen. */
async function expectRefused(response: APIResponse, reason: string) {
  // Proves which check refused it, so a broken fixture cannot pass by accident.
  expect(response.headers()["x-clerk-auth-reason"]).toBe(reason);
  const body = await response.text();
  expect(body).toContain("/admin/sign-in");
  expect(body).not.toMatch(/id="stock"|Available|Reserved|Counting gems/);
}

const past = Math.floor(Date.now() / 1000) - 3600;
for (const [name, change, reason] of [
  [
    "an expired session",
    { iat: past - 60, nbf: past - 60, exp: past },
    "session-token-expired-refresh-non-eligible-no-refresh-cookie",
  ],
  [
    "a session issued to another site",
    { azp: "http://other.example.test" },
    "token-invalid-authorized-parties",
  ],
] as const) {
  test(`${name} is refused`, async ({ context }) => {
    await signIn(context, change);
    await expectRefused(await context.request.get("/admin"), reason);
  });
}

test("a session with a forged signature is refused", async ({ context }) => {
  await signIn(context);
  const token = (await context.cookies()).find(({ name }) => name === "__session")!.value;
  const [header, , signature] = token.split(".");
  await signIn(context, { sub: "user_someoneElse" });
  const other = (await context.cookies()).find(({ name }) => name === "__session")!.value;
  // Another session's claims under the administrator's signature.
  const value = [header, other.split(".")[1], signature].join(".");
  await context.addCookies([{ name: "__session", value, url: ADMIN_URL }]);
  await expectRefused(await context.request.get("/admin"), "token-invalid-signature");
});

test("request data cannot switch the check off", async ({ request }) => {
  const response = await request.get("/admin?admin=true&bypass=1", {
    headers: {
      "x-clerk-auth-status": "signed-in",
      "x-middleware-subrequest": "src/proxy:src/proxy:src/proxy:src/proxy:src/proxy",
    },
  });
  await expectRefused(response, "session-token-and-uat-missing");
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
  expect(await page.content()).not.toMatch(/clerk|\/admin/i);
  expect(outside).toEqual([]);
  expect(await context.cookies()).toEqual([]);
});
