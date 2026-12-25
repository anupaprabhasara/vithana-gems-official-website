import type { BrowserContext } from "@playwright/test";
import { servers } from "../setup/admin";

/** Gives the browser a session, as the sign-in form would. */
export async function signIn(
  context: BrowserContext,
  change: Record<string, unknown> = {},
  server: (typeof servers)[keyof typeof servers] = servers.built,
) {
  const response = await fetch(`${server.control}/session`, {
    method: "POST",
    body: JSON.stringify(change),
  });
  await context.addCookies([
    { name: "vithana_admin", value: await response.text(), url: server.url, httpOnly: true },
  ]);
}
