import { spawn } from "node:child_process";
import { randomBytes, randomInt } from "node:crypto";
import http from "node:http";
import { defaultStoreSettings } from "@/lib/settings";
import { hashPassword, totpCode, totpStep } from "@/server/admin/credentials";
import { credentialsId, sessionId } from "@/server/admin/session";
import { disconnectDatabase } from "@/server/database";
import { AdminSession } from "@/server/models/admin-session";
import { Asset } from "@/server/models/asset";
import { Content } from "@/server/models/content";
import { Enquiry } from "@/server/models/enquiry";
import { Gem } from "@/server/models/gem";
import { Redirect } from "@/server/models/redirect";
import { StoreSettingsModel } from "@/server/models/store-settings";
import { seedDemoCatalogue } from "../../scripts/fixtures";
import { startReplicaSet } from "../../scripts/local-database";
import { seedSampleShop } from "../../scripts/samples";
import { servers, TEST_PASSWORD, TEST_TOTP_SECRET } from "./admin";

// Runs one of the servers in admin.ts with a temporary database of its own.
// The app has no test mode: it checks these sessions exactly as it does real ones.

const { control, command } =
  servers[process.argv[2] === "development" ? "development" : "built"];

const credentials = {
  passwordHash: await hashPassword(TEST_PASSWORD),
  totpSecret: TEST_TOTP_SECRET,
};

async function openSession(change: object) {
  const token = randomBytes(32).toString("base64url");
  await AdminSession.create({
    _id: sessionId(token),
    credentials: credentialsId(credentials),
    // Far from any real code, so the sign-in form can be tested alongside.
    totpStep: randomInt(1_000_000_000) + 1_000_000_000,
    expiresAt: new Date(Date.now() + 600_000),
    ...change,
  });
  return token;
}

const handedOut = new Set<number>();
const controls = http.createServer(async (request, response) => {
  let body = "";
  for await (const chunk of request) body += chunk;
  if (request.url === "/session") return response.end(await openSession(JSON.parse(body)));
  // The authenticator app. The browsers share one administrator and each code works
  // only once, so nobody gets the same code twice.
  if (request.url === "/code") {
    let step: number | undefined;
    while (step === undefined) {
      const now = totpStep(Date.now());
      step = [now, now + 1].find((candidate) => !handedOut.has(candidate));
      if (step === undefined) await new Promise((resolve) => setTimeout(resolve, 500));
    }
    handedOut.add(step);
    return response.end(totpCode(TEST_TOTP_SECRET, step));
  }
  // What the seller does elsewhere while a visitor has the page open.
  if (request.url === "/change-gem") {
    const { reference, ...change } = JSON.parse(body);
    await Gem.updateOne({ reference }, { $set: change, $inc: { revision: 1 } });
    return response.end();
  }
  // Withdraws or approves again what visitors may open.
  if (request.url === "/change-report") {
    const { reference, state } = JSON.parse(body);
    const gem = await Gem.findOne({ reference }).lean();
    await Asset.updateOne({ _id: gem!.reportAsset }, { $set: { state } });
    return response.end();
  }
  // Puts texts in place that content.spec.ts already publishes through the forms.
  if (request.url === "/set-content") {
    const { key, draft, published } = JSON.parse(body);
    const change = { draft, published, publishedAt: published && new Date() };
    await Content.updateOne({ _id: key }, { $set: change, $inc: { revision: 1 } }, { upsert: true });
    return response.end();
  }
  // The shop's choices, and the old address that a renamed stone leaves behind.
  if (request.url === "/set-settings") {
    const change = { ...defaultStoreSettings, ...JSON.parse(body) };
    await StoreSettingsModel.updateOne({ _id: "store" }, { $set: change }, { upsert: true });
    return response.end();
  }
  if (request.url === "/rename-gem") {
    const { reference, slug } = JSON.parse(body);
    const gem = await Gem.findOne({ reference }).lean();
    await Redirect.deleteOne({ scope: "gem", from: slug });
    await Redirect.create({ scope: "gem", from: gem!.slug, target: gem!._id });
    await Gem.updateOne({ reference }, { $set: { slug }, $inc: { revision: 1 } });
    return response.end();
  }
  // Pretends that a request has not changed for a while.
  if (request.url === "/age-enquiry") {
    const { reference, days } = JSON.parse(body);
    const updatedAt = new Date(Date.now() - days * 86_400_000);
    await Enquiry.collection.updateOne({ reference }, { $set: { updatedAt } });
    return response.end();
  }
  if (request.url?.startsWith("/enquiries/")) {
    const email = decodeURIComponent(request.url.slice("/enquiries/".length));
    return response.end(JSON.stringify(await Enquiry.find({ email }).lean()));
  }
  response.statusCode = 404;
  response.end();
});
await new Promise<void>((resolve) =>
  controls.listen(Number(new URL(control).port), "127.0.0.1", resolve),
);

const database = await startReplicaSet(false);
const address = new URL(database.getUri());
address.pathname = "/vithana_test";
process.env.MONGODB_URI = address.href;
// The tests count on empty pages and inboxes. `pnpm demo --full` fills them all.
await (process.argv.includes("--full") ? seedSampleShop() : seedDemoCatalogue());

const app = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", ...command, "-H", "localhost"],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      ADMIN_PASSWORD_HASH: credentials.passwordHash,
      ADMIN_TOTP_SECRET: credentials.totpSecret,
    },
  },
);

async function stop() {
  app.kill();
  controls.close();
  // Playwright signals the whole process group, so MongoDB may already be
  // closing. The library warns about that at length, then cleans up its files.
  console.warn = () => {};
  await disconnectDatabase().catch(() => {});
  await database.stop();
  process.exit();
}
process.once("SIGTERM", stop);
process.once("SIGINT", stop);
app.once("exit", stop);
