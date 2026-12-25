/** Shared by the browser tests and their admin server. All values are made up. */
const provider = "clerk.example.test";

export const PUBLISHABLE_KEY = `pk_live_${Buffer.from(`${provider}$`).toString("base64")}`;
export const ISSUER = `https://${provider}`;
export const ADMIN_ID = "user_testAdministrator";
// Clerk needs the name Next.js itself uses; 127.0.0.1 makes it proxy to itself.
export const ADMIN_URL = "http://localhost:3102";
/** Publishes the public key and signs the test sessions. */
export const KEY_SERVER_PORT = 3103;
export const KEY_SERVER_URL = `http://127.0.0.1:${KEY_SERVER_PORT}`;
