import type { Page } from "@playwright/test";
import { ADMIN_URL } from "../setup/admin";
import { quotationInput } from "../setup/enquiry";
import { signIn } from "./sign-in";
import { expect, stayLocal, test } from "./test";

// Views from a phone, read by the seller, against the production build. Runs
// after everything else, so that nobody else opens these stones.

const COUNTS = "/api/counts";

const listedPrice = async (page: Page, reference: string): Promise<number> => {
  const { gems } = await (await page.request.get(`/api/gems?references=${reference}`)).json();
  return gems[0].prices.USD;
};

/** The number of views beside a stone or category in one of the tables. */
async function views(page: Page, table: string, label: string) {
  await page.goto("/admin/reports");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Reports");
  const row = page.getByRole("table", { name: table }).getByRole("row").filter({ hasText: label });
  return (await row.count()) ? Number(await row.getByRole("cell").first().textContent()) : 0;
}

test("views reach the report without personal details, and the seller's do not", async ({
  page: seller,
  context,
  browser,
}) => {
  test.setTimeout(90_000);
  await signIn(context);
  const stone = () => views(seller, "Most viewed gemstones", "VG-001");
  const category = () => views(seller, "Popular categories", "Demo Sapphires");
  const [stoneBefore, categoryBefore] = [await stone(), await category()];

  const visitor = await browser.newContext({
    extraHTTPHeaders: { "x-forwarded-for": `reports-${crypto.randomUUID()}` },
  });
  await stayLocal(visitor);
  const phone = await visitor.newPage();
  const sent: string[] = [];
  phone.on("request", (request) => {
    if (request.url().endsWith(COUNTS)) sent.push(request.postData() ?? "");
  });
  const counted = () =>
    phone.waitForResponse(
      (response) => response.url().endsWith(COUNTS) && /gem|category/.test(response.request().postData() ?? ""),
    );
  let answer = counted();
  await phone.goto("/gems?category=demo-sapphires");
  expect((await answer).status()).toBe(204);
  answer = counted();
  await phone.goto("/gems/demo-blue-sapphire?request=quotation");
  expect((await answer).status()).toBe(204);

  // A form in use tells the counts nothing.
  await phone.goto("/contact");
  await phone.getByLabel("Your name").fill("Private Person");
  await phone.getByLabel("Email").fill("private@example.com");
  await phone.getByLabel("Message").fill("Private words");
  // The browser settles how fast a page appeared at the first click.
  await phone.getByRole("heading", { level: 1 }).click();
  await expect.poll(() => sent.some((body) => body.includes('"LCP"'))).toBe(true);
  for (const body of sent) {
    expect(body).toMatch(
      /^\{("gem":"VG-001"|"category":"demo-sapphires"|"vital":"(LCP|INP|CLS)","rating":"[a-z-]+")\}$/,
    );
  }
  expect(await visitor.cookies()).toEqual([]);
  await visitor.close();

  expect(await stone()).toBe(stoneBefore + 1);
  expect(await category()).toBe(categoryBefore + 1);
  await expect(seller.getByText("are test figures")).toBeVisible();
  const speed = seller.getByRole("table", { name: /^Page speed/ });
  const loading = speed.getByRole("row").filter({ hasText: "Loading (LCP), computers" });
  // At least the last page; the others report while they are being left.
  expect(Number(await loading.getByRole("cell").last().textContent())).toBeGreaterThan(0);

  const ignored = seller.waitForResponse((response) => response.url().endsWith(COUNTS));
  await seller.goto("/gems/demo-blue-sapphire");
  await ignored;
  expect(await stone()).toBe(stoneBefore + 1);
});

test("each total opens the list that it counts", async ({ page, context }) => {
  const asked = await page.request.post("/api/quotations", {
    headers: { origin: ADMIN_URL, "x-forwarded-for": `reports-${crypto.randomUUID()}` },
    data: quotationInput({
      reference: "VG-020",
      seenPriceMinor: await listedPrice(page, "VG-020"),
      email: `${crypto.randomUUID()}@example.com`,
    }),
  });
  expect(asked.status()).toBe(200);
  await signIn(context);
  await page.goto("/admin");
  for (const [name, noun] of [
    [/New quotation requests/, "enquir"],
    [/New messages/, "enquir"],
    [/\d+ Available/, "gem"],
    [/\d+ Reserved/, "gem"],
    [/\d+ Sold/, "gem"],
    [/\d+ Drafts/, "gem"],
  ] as const) {
    await page.goto("/admin");
    const link = page.getByRole("main").getByRole("link", { name });
    const count = parseInt((await link.textContent())!, 10);
    await page.goto((await link.getAttribute("href"))!);
    await expect(page.getByText(new RegExp(`^${count} ${noun}`))).toBeVisible();
  }
  await page.goto("/admin/reports");
  const row = page
    .getByRole("table", { name: "Quotation requests by status" })
    .getByRole("row")
    .filter({ hasText: /^New/ });
  const count = await row.getByRole("cell").first().textContent();
  await page.goto((await row.getByRole("link").getAttribute("href"))!);
  await expect(page.getByText(new RegExp(`^${count} enquir`))).toBeVisible();
});

test("days without anything say so, and every width fits", async ({ page, context }) => {
  await signIn(context);
  await page.goto("/admin/reports?from=2020-01-01&to=2020-01-31");
  await expect(page.getByText("1 January 2020 to 31 January 2020")).toBeVisible();
  await expect(page.getByRole("definition").filter({ hasText: "No data" })).toHaveCount(2);
  await expect(page.getByText("No data for these days.").first()).toBeVisible();
  for (const path of ["/admin", "/admin/reports"]) {
    for (const width of [320, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.getByText(/^(Counting|Reading) /)).toHaveCount(0);
      const spare = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(spare, `${path} at ${width}`).toBe(0);
      if (process.env.DEMO_SHOTS) {
        const name = path.split("/").at(-1);
        await page.screenshot({ path: `${process.env.DEMO_SHOTS}/${name}-${width}.png`, fullPage: true });
      }
    }
  }
});

test("a visitor without a session sees no report", async ({ request }) => {
  const body = await (await request.get("/admin/reports")).text();
  expect(body).toContain("/admin/sign-in");
  expect(body).not.toMatch(/Most viewed|by country/);
});
