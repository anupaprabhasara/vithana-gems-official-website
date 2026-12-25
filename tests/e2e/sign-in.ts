import type { BrowserContext } from "@playwright/test";
import { ADMIN_ID, ISSUER, servers } from "../setup/admin";

/** Gives the browser a session signed by the test key server. */
export async function signIn(
  context: BrowserContext,
  change: Record<string, unknown> = {},
  server: (typeof servers)[keyof typeof servers] = servers.built,
) {
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    v: 2,
    iss: ISSUER,
    azp: server.url,
    sid: "sess_test",
    sub: ADMIN_ID,
    sts: "active",
    fva: [1, 1],
    iat: now - 10,
    nbf: now - 20,
    exp: now + 600,
    ...change,
  };
  const response = await fetch(`${server.keys}/sign`, {
    method: "POST",
    body: JSON.stringify(claims),
  });
  const token = await response.text();
  await context.addCookies([
    { name: "__session", value: token, url: server.url },
    { name: "__client_uat", value: String(now - 7200), url: server.url },
  ]);
}
