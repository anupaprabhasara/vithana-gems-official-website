import { mkdirSync } from "node:fs";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";
import { ADMIN_URL, DEVELOPMENT_URL } from "./tests/setup/admin";
import { serviceEnvNames } from "./tests/setup/service-env";

const next = "node node_modules/next/dist/bin/next";
const build = `${next} build`;
const start = `${next} start -H 127.0.0.1 -p 3100`;

const adminServer =
  "node --import tsx --conditions=react-server tests/setup/admin-server.ts";

const siteURL = "http://127.0.0.1:3100";
const previewURL = `${DEVELOPMENT_URL}/dev/components`;
const previewTests = "**/preview.spec.ts";
// Both need the production build with a database.
const adminTests = ["**/admin.spec.ts", "**/layout.spec.ts", "**/catalogue.spec.ts", "**/search.spec.ts", "**/home.spec.ts"];
// These use the same database and change it, so they wait for the tests above.
const browsing = ["admin-chromium", "admin-webkit", "admin-firefox", "visitor-android"];
const enquiryTests = ["**/enquiries.spec.ts", "**/gem-detail.spec.ts", "**/saved.spec.ts"];
// The sales demo sells VG-001 and counts new requests, so it runs alone at the end.
const demoTest = "**/demo.spec.ts";
// These change texts and settings of the whole shop, so they wait for the demo.
const contentTest = "**/content.spec.ts";
// Publishes the information pages, which the tests above expect to be closed.
const pagesTest = "**/pages.spec.ts";
// Reads raw answers of the finished site. It publishes, renames and hides, then restores.
const seoTest = "**/seo.spec.ts";
// Imports and undoes a spreadsheet. It counts lines and stones, so it waits for the pages.
const importsTest = "**/imports.spec.ts";
// Sends requests as a stranger would, and removes personal details for good.
const protectionTests = ["**/security.spec.ts", "**/privacy.spec.ts"];
// Compares totals before and after a visit, so it runs last.
const reportsTest = "**/reports.spec.ts";
// These change many stones, so they use the development server's database.
const mediaTests = ["**/media.spec.ts", "**/inventory.spec.ts"];
// The development server draws the whole screen again after each change. With several
// tests at once that took up to 3.4 seconds, too close to the usual limit of five.
const developmentAnswers = { timeout: 20_000 };
const ownServer = [previewTests, ...adminTests, ...enquiryTests, demoTest, contentTest, pagesTest, seoTest, importsTest, ...protectionTests, reportsTest, ...mediaTests];

const desktop = devices["Desktop Chrome"];
const mobile = devices["iPhone 13"];
// On macOS, Firefox does not start when it cannot make a folder in the Library of the
// person running it. A home of its own also keeps test data out of there.
const firefoxHome = path.resolve(import.meta.dirname, ".local/firefox");
if (process.platform === "darwin") {
  mkdirSync(path.join(firefoxHome, "Library/Application Support"), { recursive: true });
}
const firefox = {
  ...devices["Desktop Firefox"],
  ...(process.platform === "darwin" && {
    launchOptions: { env: { ...process.env, CFFIXED_USER_HOME: firefoxHome } as Record<string, string> },
  }),
};
const android = devices["Pixel 7"];
// What visitors do on the most common kind of phone. Its layout is measured in Safari.
const visitorTests = ["**/catalogue.spec.ts", "**/search.spec.ts", "**/home.spec.ts"];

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
  use: {
    baseURL: siteURL,
    // CI publishes what failed. A trace also holds cookies, headers and typed text,
    // so it is recorded only on a computer of ours.
    trace: process.env.CI ? "off" : "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "desktop-chromium", use: desktop, testIgnore: ownServer },
    { name: "mobile-webkit", use: mobile, testIgnore: ownServer },
    { name: "desktop-firefox", use: firefox, testIgnore: ownServer },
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
      name: "admin-firefox",
      use: { ...firefox, baseURL: ADMIN_URL },
      testMatch: adminTests,
    },
    {
      name: "visitor-android",
      use: { ...android, baseURL: ADMIN_URL },
      testMatch: visitorTests,
    },
    {
      name: "enquiry-chromium",
      use: { ...desktop, baseURL: ADMIN_URL },
      testMatch: enquiryTests,
      dependencies: browsing,
    },
    {
      name: "enquiry-webkit",
      use: { ...mobile, baseURL: ADMIN_URL },
      testMatch: enquiryTests,
      dependencies: browsing,
    },
    {
      name: "enquiry-firefox",
      use: { ...firefox, baseURL: ADMIN_URL },
      testMatch: enquiryTests,
      dependencies: browsing,
    },
    {
      name: "enquiry-android",
      use: { ...android, baseURL: ADMIN_URL },
      testMatch: enquiryTests,
      dependencies: browsing,
    },
    {
      name: "demo",
      use: { ...mobile, baseURL: ADMIN_URL },
      testMatch: demoTest,
      dependencies: ["enquiry-chromium", "enquiry-webkit", "enquiry-firefox", "enquiry-android"],
    },
    {
      name: "content",
      use: { ...desktop, baseURL: ADMIN_URL },
      testMatch: contentTest,
      dependencies: ["demo"],
    },
    {
      name: "pages",
      use: { ...mobile, baseURL: ADMIN_URL },
      testMatch: pagesTest,
      dependencies: ["content"],
    },
    {
      name: "seo",
      use: { ...desktop, baseURL: ADMIN_URL },
      testMatch: seoTest,
      dependencies: ["pages"],
    },
    {
      name: "imports",
      use: { ...desktop, baseURL: ADMIN_URL },
      testMatch: importsTest,
      dependencies: ["seo"],
    },
    {
      name: "protection",
      use: { ...desktop, baseURL: ADMIN_URL },
      testMatch: protectionTests,
      dependencies: ["imports"],
      // Both files change the shop's settings.
      workers: 1,
    },
    {
      name: "reports",
      use: { ...desktop, baseURL: ADMIN_URL },
      testMatch: reportsTest,
      dependencies: ["protection"],
      // One test counts the views that another would add.
      fullyParallel: false,
    },
    {
      name: "media-chromium",
      use: { ...desktop, baseURL: DEVELOPMENT_URL },
      testMatch: mediaTests,
      expect: developmentAnswers,
    },
    {
      name: "media-webkit",
      use: { ...mobile, baseURL: DEVELOPMENT_URL },
      testMatch: mediaTests,
      expect: developmentAnswers,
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
      // The same build, with a temporary database and a test administrator.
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
