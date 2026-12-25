import { test as base, type BrowserContext } from "@playwright/test";

/** Aborts any request leaving this machine. */
export const stayLocal = (context: BrowserContext) =>
  context.route(
    (url) =>
      /^https?:$/.test(url.protocol) && !["127.0.0.1", "localhost"].includes(url.hostname),
    (route) => route.abort(),
  );

/** Browser test that aborts any request leaving this machine. */
export const test = base.extend({
  context: async ({ context }, run) => {
    await stayLocal(context);
    await run(context);
  },
});

export { expect } from "@playwright/test";
