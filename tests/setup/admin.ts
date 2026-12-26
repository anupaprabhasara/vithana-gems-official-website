/** Shared by the browser tests and their servers. All values are made up. */
export const TEST_PASSWORD = "test-only-password";
export const TEST_TOTP_SECRET = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP";

// Each server has its own database and a control address, which prepares
// sessions and plays the seller while a visitor has the page open.
export const servers = {
  /** The production build. */
  built: {
    url: "http://localhost:3102",
    control: "http://127.0.0.1:3103",
    command: ["start", "-p", "3102"],
  },
  /** `next dev`, where the component preview exists. */
  development: {
    url: "http://localhost:3101",
    control: "http://127.0.0.1:3106",
    command: ["dev", "-p", "3101"],
  },
} as const;
export const ADMIN_URL = servers.built.url;
export const DEVELOPMENT_URL = servers.development.url;
