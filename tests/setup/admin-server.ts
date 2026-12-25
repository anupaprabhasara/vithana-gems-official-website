import { spawn } from "node:child_process";
import { createSign, generateKeyPairSync } from "node:crypto";
import http from "node:http";
import { disconnectDatabase } from "@/server/database";
import { seedDemoData } from "../../scripts/fixtures";
import { startReplicaSet } from "../../scripts/local-database";
import { ADMIN_ID, KEY_SERVER_PORT, KEY_SERVER_URL, PUBLISHABLE_KEY } from "./admin";

// Runs the production build against a stand-in for Clerk's key endpoint. The
// app has no test mode: it verifies these sessions exactly as it does real ones.

const KEY_ID = "ins_test";
/** Clerk's own mark for a session token, as opposed to its other tokens. */
const SESSION_CATEGORY = "cl_B7d4PD111AAA";
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const encode = (value: object) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");

function sign(claims: object) {
  const header = { alg: "RS256", cat: SESSION_CATEGORY, kid: KEY_ID, typ: "JWT" };
  const content = `${encode(header)}.${encode(claims)}`;
  const signature = createSign("RSA-SHA256").update(content).sign(privateKey);
  return `${content}.${signature.toString("base64url")}`;
}

const keys = http.createServer(async (request, response) => {
  if (request.url === "/v1/jwks") {
    const jwk = publicKey.export({ format: "jwk" });
    response.setHeader("Content-Type", "application/json");
    return response.end(
      JSON.stringify({ keys: [{ ...jwk, kid: KEY_ID, alg: "RS256", use: "sig" }] }),
    );
  }
  if (request.url === "/sign" && request.method === "POST") {
    let body = "";
    for await (const chunk of request) body += chunk;
    return response.end(sign(JSON.parse(body)));
  }
  response.statusCode = 404;
  response.end();
});
await new Promise<void>((resolve) =>
  keys.listen(KEY_SERVER_PORT, "127.0.0.1", resolve),
);

const database = await startReplicaSet(false);
const address = new URL(database.getUri());
address.pathname = "/vithana_test";
process.env.MONGODB_URI = address.href;
await seedDemoData();
await disconnectDatabase();

const app = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "localhost", "-p", "3102"],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: PUBLISHABLE_KEY,
      CLERK_SECRET_KEY: ["sk", "test", "local"].join("_"),
      CLERK_ADMIN_USER_ID: ADMIN_ID,
      CLERK_API_URL: KEY_SERVER_URL,
    },
  },
);

async function stop() {
  app.kill();
  keys.close();
  // Playwright signals the whole process group, so MongoDB may already be
  // closing. The library warns about that at length, then cleans up its files.
  console.warn = () => {};
  await database.stop();
  process.exit();
}
process.once("SIGTERM", stop);
process.once("SIGINT", stop);
app.once("exit", stop);
