import { globSync } from "node:fs";
import type { Page } from "@playwright/test";
import { ADMIN_URL } from "../setup/admin";
import { contactInput } from "../setup/enquiry";
import { signIn } from "./sign-in";
import { ready } from "./storefront";
import { expect, test } from "./test";

// What a stranger gets from every private address of the production build, and
// what browsers are told about every answer.

const PRIVATE = "Private Person";

test("every private page and address refuses strangers", async ({ page, context, playwright }) => {
  test.setTimeout(90_000);
  const stranger = await playwright.request.newContext({ baseURL: ADMIN_URL });
  const sent = await stranger.post("/api/contact", {
    headers: { origin: ADMIN_URL, "x-forwarded-for": `test-${crypto.randomUUID()}` },
    data: contactInput({ name: PRIVATE }),
  });
  const { reference } = await sent.json();

  // Real records, so that a missing check would show them.
  await signIn(context);
  const find = async (address: string, pattern: RegExp) => {
    const html = await (await context.request.get(address)).text();
    return pattern.exec(html)![1];
  };
  const gem = await find("/admin/gems?q=VG-006", /\/admin\/gems\/([a-f0-9]{24})/);
  const asset = await find("/admin/gems?q=VG-001", /\/api\/admin\/media\/([a-f0-9]{24})/);
  const values = (file: string): Record<string, string> => ({
    "[id]": file.includes("media") ? asset : gem,
    "[reference]": reference,
    "[key]": "testimonials",
  });
  const addresses = (pattern: string) =>
    globSync(pattern, { cwd: "src/app" }).map(
      (file) =>
        `/${file
          .replace(/\(signed-in\)\//, "")
          .replace(/\/?(page\.tsx|route\.ts)$/, "")
          .replace(/\[\w+\]/g, (name) => values(file)[name])}`,
    );
  const secrets = new RegExp(`${PRIVATE}|visitor@example\\.com|Demo Hidden|VG-00\\d|aria-label="Admin"`);

  const pages = addresses("admin/(signed-in)/**/page.tsx");
  expect(pages.length).toBeGreaterThan(14);
  expect(pages).toContain(`/admin/enquiries/${reference}`);
  for (const address of pages) {
    for (const headers of [{}, { rsc: "1" }, { cookie: `vithana_admin=${"a".repeat(43)}` }]) {
      const answer = await stranger.get(address, { headers: headers as Record<string, string> });
      const body = await answer.text();
      expect(body, address).toContain("/admin/sign-in");
      expect(body, address).not.toMatch(secrets);
      expect(answer.headers()["cache-control"], address).toContain("no-store");
    }
  }
  // The same words are there for the administrator, so the check above can fail.
  await page.goto(`/admin/enquiries/${reference}`);
  await expect(page.getByText(PRIVATE)).toBeVisible();

  const routes = addresses("api/admin/**/route.ts");
  expect(routes.length).toBeGreaterThan(5);
  for (const address of routes) {
    for (const method of ["GET", "POST", "PUT"]) {
      const answer = await stranger.fetch(address, { method });
      expect(answer.status(), `${method} ${address}`).toBe(401);
      expect(await answer.text()).toBe("Please sign in");
      expect(answer.headers()["cache-control"]).toContain("no-store");
      // A made-up cookie gets further, and is refused beside the data.
      const forged = await stranger.fetch(address, {
        method,
        headers: { cookie: `vithana_admin=${"a".repeat(43)}` },
      });
      expect([401, 405], `${method} ${address}`).toContain(forged.status());
      expect(["", "Please sign in"], address).toContain(await forged.text());
    }
  }
  await stranger.dispose();
});

test("a captured server action is worthless without the session and the site", async ({
  page,
  context,
  playwright,
}) => {
  await signIn(context);
  await page.goto("/admin/settings");
  const tick = page.locator('[name="defaultCurrencyConfirmed"]');
  const before = await tick.isChecked();
  // Holds back what the browser sends, so that only the copies below arrive.
  let caught: { headers: Record<string, string>; data: string } | null = null;
  await page.route("**/admin/settings", async (route) => {
    const request = route.request();
    if (request.method() !== "POST") return route.continue();
    caught = { headers: await request.allHeaders(), data: request.postData() ?? "" };
    return route.abort();
  });
  await tick.click();
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect.poll(() => caught).not.toBeNull();
  await page.unroute("**/admin/settings");

  const names = ["accept", "content-type", "next-action", "next-router-state-tree"];
  const { headers: all, data } = caught!;
  const headers = Object.fromEntries(names.filter((name) => all[name]).map((name) => [name, all[name]]));
  const [{ value: session }] = await context.cookies();
  const cookie = `vithana_admin=${session}`;
  const sender = await playwright.request.newContext({ baseURL: ADMIN_URL });
  const send = async (extra: Record<string, string>) => {
    const answer = await sender.post("/admin/settings", {
      headers: { ...headers, ...extra },
      data,
      maxRedirects: 0,
    });
    await page.goto("/admin/settings");
    return { status: answer.status(), saved: (await tick.isChecked()) !== before };
  };
  expect((await send({ origin: ADMIN_URL })).saved).toBe(false);
  const foreign = await send({ origin: "https://evil.example", cookie });
  expect(foreign).toEqual({ status: 500, saved: false });
  // The copy itself is good: from the signed-in site it works.
  expect(await send({ origin: ADMIN_URL, cookie })).toEqual({ status: 200, saved: true });
  await sender.dispose();
  await tick.click();
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Settings saved")).toBeVisible();
});

test("the proof behind a claim is in no public answer", async ({ context, request }) => {
  const secrets = /Demo evidence|(origin|treatment|classification)Evidence|quotationCount|storageKey|cleanKey/;
  for (const address of [
    "/",
    "/gems",
    "/gems?origin=demo+origin",
    "/gems/demo-blue-sapphire",
    "/gems/demo-blue-sapphire?currency=LKR",
    "/api/gems?references=VG-001",
    "/sitemap.xml",
  ]) {
    for (const headers of [{}, { rsc: "1" }, { "user-agent": "facebookexternalhit/1.1" }] as Record<string, string>[]) {
      const answer = await request.get(address, { headers });
      expect(answer.status(), address).toBe(200);
      expect(await answer.text(), address).not.toMatch(secrets);
    }
  }
  // The claim itself is on show, and the administrator does see its proof.
  expect(await (await request.get("/gems/demo-blue-sapphire")).text()).toContain("Demo origin");
  await signIn(context);
  const list = await (await context.request.get("/admin/gems?q=VG-001")).text();
  const editor = /\/admin\/gems\/[a-f0-9]{24}/.exec(list)![0];
  expect(await (await context.request.get(editor)).text()).toMatch(secrets);
});

test("every answer carries the protective headers", async ({ request }) => {
  for (const address of [
    "/",
    "/gems",
    "/gems/demo-blue-sapphire",
    "/no-such-page",
    "/admin/sign-in",
    "/api/gems?references=VG-001",
    "/api/admin/enquiries/new",
    "/api/gems/demo-blue-sapphire/report",
    "/sitemap.xml",
  ]) {
    const headers = (await request.get(address)).headers();
    expect(headers, address).toMatchObject({
      "x-content-type-options": "nosniff",
      "x-frame-options": "DENY",
      "referrer-policy": "strict-origin-when-cross-origin",
      "strict-transport-security": "max-age=31536000",
    });
    const policy = headers["content-security-policy"];
    for (const rule of ["default-src 'self'", "object-src 'none'", "frame-ancestors 'none'"]) {
      expect(policy, address).toContain(rule);
    }
    expect(policy).not.toContain("unsafe-eval");
    // Only the administrator's pages may send anything elsewhere.
    expect(policy.includes("https:"), address).toBe(address.startsWith("/admin"));
    expect(headers).not.toHaveProperty("x-powered-by");
  }
});

/** Everything the browser refused because of the policy. */
async function watchPolicy(page: Page) {
  const refused: string[] = [];
  await page.exposeFunction("reportRefusal", (text: string) => refused.push(text));
  await page.addInitScript(() =>
    document.addEventListener("securitypolicyviolation", (event) => {
      // Zod asks once whether it may compile code, and works without.
      if (event.blockedURI === "eval") return;
      (window as unknown as { reportRefusal: (text: string) => void }).reportRefusal(
        `${location.pathname}: ${event.violatedDirective} ${event.blockedURI}`,
      );
    }),
  );
  return refused;
}

test("the content policy stops nothing that the site needs", async ({ page, context }) => {
  test.setTimeout(60_000);
  const refused = await watchPolicy(page);
  for (const address of ["/", "/gems", "/gems/demo-blue-sapphire", "/wishlist", "/compare", "/contact"]) {
    await page.goto(address);
    await ready(page);
  }
  await signIn(context);
  for (const address of ["/admin", "/admin/gems", "/admin/media", "/admin/reports", "/admin/privacy"]) {
    await page.goto(address);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
  expect(refused).toEqual([]);
  // The upload address is open to these pages, and nothing else outside is.
  await page.evaluate(() =>
    Promise.allSettled([
      fetch("https://vercel.com/api/blob/?pathname=x", { method: "PUT" }),
      fetch("https://evil.example/"),
    ]),
  );
  await expect.poll(() => refused).toEqual([
    "/admin/privacy: connect-src https://evil.example/",
  ]);
});
