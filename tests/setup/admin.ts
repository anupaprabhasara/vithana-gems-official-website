/** Shared by the browser tests and their admin server. All values are made up. */
const provider = "clerk.example.test";

export const PUBLISHABLE_KEY = `pk_live_${Buffer.from(`${provider}$`).toString("base64")}`;
export const ISSUER = `https://${provider}`;
export const ADMIN_ID = "user_testAdministrator";
// Clerk needs the name Next.js itself uses; 127.0.0.1 makes it proxy to itself.
// Each server has its own database, files and key server, which publishes the
// public key and signs the test sessions.
export const servers = {
  /** The production build. */
  built: {
    url: "http://localhost:3102",
    keys: "http://127.0.0.1:3103",
    command: ["start", "-p", "3102"],
  },
  /** `next dev`, the only place where local files and previews exist. */
  development: {
    url: "http://localhost:3101",
    keys: "http://127.0.0.1:3104",
    command: ["dev", "-p", "3101"],
  },
} as const;
export const ADMIN_URL = servers.built.url;
export const DEVELOPMENT_URL = servers.development.url;
