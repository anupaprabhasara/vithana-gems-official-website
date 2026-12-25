import { test as base } from "@playwright/test";

/** Browser test that aborts any request leaving this machine. */
export const test = base.extend({
  context: async ({ context }, run) => {
    await context.route(
      (url) => /^https?:$/.test(url.protocol) && url.hostname !== "127.0.0.1",
      (route) => route.abort(),
    );
    await run(context);
  },
});

export { expect } from "@playwright/test";
