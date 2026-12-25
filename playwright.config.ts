import { defineConfig, devices } from "@playwright/test";
import { serviceEnvNames } from "./tests/setup/service-env";

const next = "node node_modules/next/dist/bin/next";
const start = `${next} start -H 127.0.0.1 -p 3100`;

const siteURL = "http://127.0.0.1:3100";
const previewURL = "http://127.0.0.1:3101/dev/components";
const previewTests = "**/preview.spec.ts";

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
    { name: "desktop-chromium", use: desktop, testIgnore: previewTests },
    { name: "mobile-webkit", use: mobile, testIgnore: previewTests },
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
      command: process.env.E2E_BUILD ? `${next} build && ${start}` : start,
      url: siteURL,
    },
    {
      ...server,
      command: `${next} dev -H 127.0.0.1 -p 3101`,
      url: previewURL,
    },
  ],
});
