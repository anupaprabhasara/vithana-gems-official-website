import type { Page } from "@playwright/test";
import { expect } from "./test";

/** Clicks are ignored until React has taken over the page. */
export async function ready(page: Page) {
  await page.waitForFunction(() => {
    const button = document.querySelector("header [aria-pressed]");
    return button && Object.keys(button).some((key) => key.startsWith("__react"));
  });
}

/** The selector is in the header on wide screens and in the menu on phones. */
export async function choose(page: Page, code: string) {
  await ready(page);
  const menuButton = page.getByRole("button", { name: "Menu", exact: true });
  const inMenu = await menuButton.isVisible();
  if (inMenu) await menuButton.click();
  const button = page.getByRole("button", { name: code, exact: true });
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
  if (inMenu) await page.getByRole("button", { name: "Close menu" }).click();
}
