import { defineConfig, devices } from "@playwright/test";
import { ADMIN_URL, DEVELOPMENT_URL, PUBLISHABLE_KEY } from "./tests/setup/admin";
import { serviceEnvNames } from "./tests/setup/service-env";

const next = "node node_modules/next/dist/bin/next";
// Next.js fixes this public value while building. It is made up and names no
// real account; the servers below still start without any key.
const build = `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY='${PUBLISHABLE_KEY}' ${next} build`;
const start = `${next} start -H 127.0.0.1 -p 3100`;

const adminServer =
  "node --import tsx --conditions=react-server tests/setup/admin-server.ts";

const siteURL = "http://127.0.0.1:3100";
const previewURL = `${DEVELOPMENT_URL}/dev/components`;
const previewTests = "**/preview.spec.ts";
// Both need the production build with a database.
const adminTests = ["**/admin.spec.ts", "**/catalogue.spec.ts"];
// Both need local files, which exist only in development.
const mediaTests = ["**/media.spec.ts", "**/inventory.spec.ts"];
const ownServer = [previewTests, ...adminTests, ...mediaTests];

const desktop = devices["Desktop Chrome"];
const mobile = devices["iPhone 13"];

const server = {
  timeout: 180_000,
  reuseExistingServer: false,
  // Blank values take precedence over .env.local, so no real service is used.
  env: Object.fromEntries(serviceEnvNames().map((name) => [name, ""])),
};

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "**/*.spec.ts",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  use: { baseURL: siteURL, trace: "retain-on-failure" },
  projects: [
    { name: "desktop-chromium", use: desktop, testIgnore: ownServer },
    { name: "mobile-webkit", use: mobile, testIgnore: ownServer },
    {
      name: "admin-chromium",
      use: { ...desktop, baseURL: ADMIN_URL },
      testMatch: adminTests,
    },
    {
      name: "admin-webkit",
      use: { ...mobile, baseURL: ADMIN_URL },
      testMatch: adminTests,
    },
    {
      name: "media-chromium",
      use: { ...desktop, baseURL: DEVELOPMENT_URL },
      testMatch: mediaTests,
    },
    {
      name: "media-webkit",
      use: { ...mobile, baseURL: DEVELOPMENT_URL },
      testMatch: mediaTests,
    },
    // The component preview exists only in development.
    {
      name: "preview-chromium",
      use: { ...desktop, baseURL: previewURL },
      testMatch: previewTests,
    },
    {
      name: "preview-webkit",
      use: { ...mobile, baseURL: previewURL },
      testMatch: previewTests,
    },
  ],
  webServer: [
    {
      ...server,
      // The build runs here too, so it also gets the blank values above.
      command: process.env.E2E_BUILD ? `${build} && ${start}` : start,
      url: siteURL,
    },
    {
      ...server,
      // The same build, with a local stand-in for the sign-in provider.
      command: adminServer,
      url: `${ADMIN_URL}/admin/sign-in`,
      gracefulShutdown: { signal: "SIGTERM", timeout: 10_000 },
    },
    {
      ...server,
      command: `${adminServer} development`,
      url: previewURL,
      gracefulShutdown: { signal: "SIGTERM", timeout: 10_000 },
    },
  ],
});
