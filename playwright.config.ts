import { defineConfig, devices } from "@playwright/test";
import { serviceEnvNames } from "./tests/setup/service-env";

const baseURL = "http://127.0.0.1:3100";
const next = "node node_modules/next/dist/bin/next";
const start = `${next} start -H 127.0.0.1 -p 3100`;

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "**/*.spec.ts",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  use: { baseURL, trace: "retain-on-failure" },
  projects: [
    { name: "desktop-chromium", use: devices["Desktop Chrome"] },
    { name: "mobile-webkit", use: devices["iPhone 13"] },
  ],
  webServer: {
    // The build runs here too, so it also gets the blank values below.
    command: process.env.E2E_BUILD ? `${next} build && ${start}` : start,
    timeout: 180_000,
    url: baseURL,
    reuseExistingServer: false,
    // Blank values take precedence over .env.local, so no real service is used.
    env: Object.fromEntries(serviceEnvNames().map((name) => [name, ""])),
  },
});
