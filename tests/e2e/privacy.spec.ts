import type { Page } from "@playwright/test";
import { ADMIN_URL, servers } from "../setup/admin";
import { contactInput } from "../setup/enquiry";
import { signIn } from "./sign-in";
import { expect, test } from "./test";

// The seller removes personal details for good, in the production build.

async function write(page: Page, name: string): Promise<string> {
  const answer = await page.request.post("/api/contact", {
    headers: { origin: ADMIN_URL, "x-forwarded-for": `test-${crypto.randomUUID()}` },
    data: contactInput({ name, email: `${crypto.randomUUID()}@example.com` }),
  });
  return (await answer.json()).reference;
}

test("the details of one person are removed after a confirmation", async ({ page, context }) => {
  await signIn(context);
  const reference = await write(page, "Forget Me");
  await page.goto(`/admin/enquiries/${reference}`);
  const main = page.getByRole("main");
  await expect(main).toContainText("Forget Me");
  const remove = page.getByRole("button", { name: "Remove personal details" });
  page.once("dialog", (dialog) => dialog.dismiss());
  await remove.click();
  await expect(main).toContainText("Forget Me");
  page.once("dialog", (dialog) => dialog.accept());
  await remove.click();
  await expect(page.getByText("The personal details were removed on")).toBeVisible();
  await expect(main).not.toContainText(/Forget Me|@example\.com|When are you open/);
  await expect(page.getByLabel("New note")).toHaveCount(0);
  await page.getByRole("button", { name: "Mark as closed" }).click();
  await expect(page.getByText("New to Closed")).toBeVisible();

  await page.goto("/admin/privacy");
  await expect(page.getByRole("list", { name: "Record of removals" })).toContainText(
    `${reference}: The person asked for it`,
  );
});

test("a retention period is tried out, confirmed and then applied by hand", async ({
  page,
  context,
}) => {
  await signIn(context);
  const reference = await write(page, "Long Ago");
  await fetch(`${servers.built.control}/age-enquiry`, {
    method: "POST",
    body: JSON.stringify({ reference, days: 800 }),
  });
  const save = async (change: () => Promise<unknown>) => {
    await page.goto("/admin/settings");
    await change();
    await page.getByRole("button", { name: "Save settings" }).click();
    await expect(page.getByText("Settings saved")).toBeVisible();
    await page.goto("/admin/privacy");
  };
  const period = page.getByLabel("How long buyers' details are kept");
  const button = page.getByRole("button", { name: /^Remove the details/ });

  await page.goto("/admin/privacy");
  await expect(page.getByText("every request is kept")).toBeVisible();
  await save(() => period.selectOption("24-months"));
  await expect(page.getByText("only a trial run")).toBeVisible();
  await expect(page.getByRole("link", { name: reference })).toBeVisible();
  await expect(button).toHaveCount(0);

  await save(() => page.locator('[name="enquiryRetentionConfirmed"]').check());
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const spare = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(spare, `${width}`).toBe(0);
  }
  page.once("dialog", (dialog) => dialog.accept());
  await button.click();
  await expect(page.getByRole("list", { name: "Record of removals" })).toContainText(
    `${reference}: The retention period had passed`,
  );
  await expect(page.getByText("0 requests have not changed")).toBeVisible();
  await save(() => period.selectOption("keep"));
  await expect(page.getByText("every request is kept")).toBeVisible();
});
