import { expect, test } from "./test";

test("home page loads in English without browser errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle("Vithana Gems");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(
    page.getByRole("heading", { level: 1, name: "Vithana Gems" }),
  ).toBeVisible();
  // Proves the stylesheet was built and applied.
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(11, 24, 54)");
  expect(errors).toEqual([]);
});

test("unknown addresses return a helpful 404", async ({ page }) => {
  const response = await page.goto("/no-such-page");
  expect(response?.status()).toBe(404);
  await page.getByRole("link", { name: "Return to the home page" }).click();
  await expect(page).toHaveURL("/");
});

test("the prompt pack is not served", async ({ request }) => {
  for (const path of [
    "/.claude/skills/vithana/START-HERE.md",
    "/docs/vithana/BRIEF.md",
  ]) {
    expect((await request.get(path)).status()).toBe(404);
  }
});
