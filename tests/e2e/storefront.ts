import type { Page, TestInfo } from "@playwright/test";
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

/**
 * One stone for each kind of browser. They share one database, so a test that
 * changes a stone would otherwise disturb the same test in another browser.
 */
export function ownStone<Stone>(
  { project }: TestInfo,
  stones: Record<"chromium" | "webkit" | "firefox" | "android", Stone>,
): Stone {
  const kind = Object.keys(stones).find((name) => project.name.endsWith(name));
  if (!kind) throw new Error(`Give ${project.name} a stone of its own.`);
  return stones[kind as keyof typeof stones];
}
