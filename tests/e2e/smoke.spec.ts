import { globSync, readFileSync } from "node:fs";
import { ownerPages, sitePages, standardPages } from "@/lib/site";
import { expect, test } from "./test";

test("home page loads in English without browser errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle("Vithana Gems | Gemstones from Sri Lanka");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(
    page.getByRole("heading", { level: 1, name: "Gemstones from Sri Lanka" }),
  ).toBeVisible();
  // Proves the stylesheet was built and applied.
  await expect(page.getByRole("banner")).toHaveCSS(
    "background-color",
    "rgb(11, 29, 54)",
  );
  expect(errors).toEqual([]);
});

test("a drawing fills the opening while there is no photograph", async ({ page, isMobile }) => {
  await page.goto("/");
  const opening = page.getByRole("main").locator(".surface-navy").first();
  await expect(opening.locator("img")).toHaveCount(0);
  const drawing = opening.locator("svg");
  await expect(drawing).toBeVisible({ visible: !isMobile });
  // It says nothing, so it is no picture for those who cannot see it.
  await expect(opening.getByRole("img")).toHaveCount(0);
  if (isMobile) return;
  const words = (await opening.getByRole("heading", { level: 1 }).boundingBox())!;
  const beside = (await drawing.boundingBox())!;
  expect(beside.x).toBeGreaterThan(words.x + words.width);
});

test("the logo shows the name, says it and leads home", async ({ page }) => {
  await page.goto("/contact");
  for (const part of ["banner", "contentinfo"] as const) {
    const logo = page.getByRole(part).getByRole("link", { name: "Vithana Gems", exact: true });
    await expect(logo).toHaveAttribute("href", "/");
    const drawn = (await logo.locator("svg").boundingBox())!;
    expect(drawn.width).toBeGreaterThan(150);
    // White on navy: 4.5 to 1 and far more.
    await expect(logo.locator("svg")).toHaveCSS("fill", "rgb(255, 255, 255)");
  }
});

test("unknown addresses return a helpful 404", async ({ page }) => {
  const response = await page.goto("/no-such-page");
  expect(response?.status()).toBe(404);
  await page.getByRole("link", { name: "Return to the home page" }).click();
  await expect(page).toHaveURL("/");
});

test("every page and link offered to visitors works", async ({
  page,
  request,
}) => {
  const addresses = new Set<string>();
  for (const { href } of standardPages.map((page) => sitePages[page])) {
    expect((await page.goto(href))?.status(), href).toBe(200);
    // Read together, because a link may go while the page is still arriving.
    const links = await page
      .locator("a[href^='/']")
      .evaluateAll((items) => items.map((item) => item.getAttribute("href")!));
    for (const link of links) addresses.add(link);
  }
  expect(addresses).toContain("/");
  // Nothing is known to be published here, so nothing is promised.
  for (const page of ownerPages) expect(addresses).not.toContain(sitePages[page].href);
  for (const address of addresses) {
    expect((await request.get(address)).status(), address).toBe(200);
  }
});

test("the skip link moves past the header", async ({ page, isMobile }) => {
  test.skip(isMobile, "Safari does not tab to links by default");
  await page.goto("/");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to main content" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
});

test("the component preview is not in production", async ({ request }) => {
  expect((await request.get("/dev/components")).status()).toBe(404);
});

test("the build holds no demo data, test credentials or local database", () => {
  const files = globSync(".next/{server,static}/**/*.{js,json,html,rsc,map}");
  const holds = (pattern: RegExp) => files.filter((file) => pattern.test(readFileSync(file, "utf8")));
  // Proves that the search finds what is there.
  expect(holds(/Gemstones from Sri Lanka/)).not.toEqual([]);
  expect(
    holds(/demo-sapphires|Demo Blue Sapphire|Demo stand-in|JBSWY3DPEHPK3PXP|test-only-password|127\.0\.0\.1:27117|dev\/components/),
  ).toEqual([]);
});

test("the prompt pack is not served", async ({ request }) => {
  for (const path of [
    "/.claude/skills/vithana/START-HERE.md",
    "/docs/vithana/BRIEF.md",
  ]) {
    expect((await request.get(path)).status()).toBe(404);
  }
});

test("the admin area stays shut when sign-in is not set up", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL("/admin/sign-in");
  await expect(page.getByText("Sign-in is not available")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Admin" })).toHaveCount(0);
});

test("a message that cannot be saved stays in the form", async ({ page }) => {
  await page.goto("/contact");
  await page.getByLabel("Your name").fill("Test Visitor");
  await page.getByLabel("Email").fill("visitor@example.com");
  await page.getByLabel("Subject").fill("A question");
  await page.getByLabel("Message").fill("Do you post abroad?");
  const send = page.getByRole("button", { name: "Send message" });
  await send.click();
  const alert = page.getByRole("main").getByRole("alert");
  await expect(alert).toContainText("could not confirm that this was saved");
  await expect(page.getByLabel("Message")).toHaveValue("Do you post abroad?");
  await expect(page.getByText("has been received")).toHaveCount(0);
  await expect(send).toBeEnabled();
});

test("the catalogue offers another try when the database is away", async ({ page }) => {
  for (const address of ["/gems", "/gems/any-stone"]) {
    await page.goto(address);
    await expect(page.getByRole("alert").filter({ hasText: "could not load" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
    await expect(page.getByRole("banner")).toBeVisible();
  }
});
