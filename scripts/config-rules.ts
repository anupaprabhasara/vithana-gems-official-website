import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import mongoose from "mongoose";
import { type SettingKey, settingKeys, settingTexts } from "@/lib/settings";
import { verifyPassword } from "@/server/admin/credentials";
import { findMissingContent } from "@/server/content";
import { connectDatabase } from "@/server/database";
import { adminCredentials, blobToken, databaseUri, usesLocalDatabase } from "@/server/env";
import { models } from "@/server/indexes";
import { fileSize } from "@/server/media/storage";
import { Asset } from "@/server/models/asset";
import { Category } from "@/server/models/category";
import { Enquiry } from "@/server/models/enquiry";
import { Gem } from "@/server/models/gem";
import { SETTINGS_ID, StoreSettingsModel } from "@/server/models/store-settings";

// What `pnpm config:check` looks at. It only reads, and a finding never quotes
// a value: it names the setting and says what is wrong with it.

export const stages = ["local", "preview", "live"] as const;
export type Stage = (typeof stages)[number];

export type Finding = {
  /** "blocker" stops a release, "owner" waits for a person, "note" is only said. */
  level: "ready" | "blocker" | "owner" | "note";
  text: string;
};
const ready = (text: string): Finding => ({ level: "ready", text });
const blocker = (text: string): Finding => ({ level: "blocker", text });
const owner = (text: string): Finding => ({ level: "owner", text });
const note = (text: string): Finding => ({ level: "note", text });

export const settingNames = [
  "MONGODB_URI",
  "ADMIN_PASSWORD_HASH",
  "ADMIN_TOTP_SECRET",
  "BLOB_PRIVATE_READ_WRITE_TOKEN",
] as const;
type Settings = Partial<Record<(typeof settingNames)[number], string>>;

/** Only our four settings, so nothing else in the file can have an effect. */
export function readSettings(file: string): Settings {
  const values = parseEnv(readFileSync(file, "utf8"));
  return Object.fromEntries(settingNames.map((name) => [name, values[name]?.trim() || undefined]));
}

/** The site's own modules read process.env, so the file takes its place completely. */
export function applySettings(settings: Settings): void {
  for (const name of settingNames) {
    if (settings[name]) process.env[name] = settings[name];
    else delete process.env[name];
  }
}

// These stand in tests/setup/admin.ts, in a public repository.
const PUBLIC_TOTP_SECRET = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP";
const PUBLIC_PASSWORD = "test-only-password";

export function checkDatabaseAddress(stage: Stage): Finding[] {
  let address: string;
  try {
    address = databaseUri();
  } catch {
    return [blocker("MONGODB_URI is missing or is not a MongoDB address.")];
  }
  if (stage === "local") {
    return [
      ready("MONGODB_URI is a MongoDB address."),
      usesLocalDatabase()
        ? note("The database is on this computer. Files are kept in it too.")
        : note("The database is not on this computer. What you change under `pnpm dev` is changed there."),
    ];
  }
  if (usesLocalDatabase()) return [blocker("MONGODB_URI leads to a database on this computer.")];
  const found: Finding[] = [];
  // Several hosts in one address are allowed, which URL cannot read.
  const [, protocol, user, name = "", query = ""] =
    /^(mongodb(?:\+srv)?):\/\/(?:([^@/]*)@)?[^/?]+(?:\/([^?]*))?(?:\?(.*))?$/.exec(address) ?? [];
  const options = new URLSearchParams(query);
  const encrypted = options.get("tls") ?? options.get("ssl") ?? String(protocol === "mongodb+srv");
  if (encrypted !== "true" || options.get("tlsInsecure") === "true") {
    found.push(blocker("MONGODB_URI does not use an encrypted, checked connection. Use the mongodb+srv address from Atlas."));
  }
  if (!user?.includes(":") || /[<>]/.test(user)) {
    found.push(blocker("MONGODB_URI has no user name and password, or still has the placeholder from Atlas."));
  }
  const other = stage === "live" ? "preview" : "live";
  if (!name) {
    found.push(blocker(`MONGODB_URI names no database. Write one before the "?", such as vithana_${stage}.`));
  } else if (new RegExp(`(^|[_-])(dev|test|demo|sample|local|restore|${other})([_-]|$)`, "i").test(name)) {
    found.push(blocker(`MONGODB_URI names a database that is not meant for the ${stage} site.`));
  }
  return found.length ? found : [ready("MONGODB_URI is encrypted, has a user and names a database.")];
}

async function checkSignIn(stage: Stage): Promise<Finding[]> {
  const credentials = adminCredentials();
  if (!credentials) {
    const text = "ADMIN_PASSWORD_HASH or ADMIN_TOTP_SECRET is missing or malformed, so nobody can sign in.";
    return [stage === "local" ? note(text) : blocker(text)];
  }
  const published =
    credentials.totpSecret === PUBLIC_TOTP_SECRET ||
    (await verifyPassword(PUBLIC_PASSWORD, credentials.passwordHash));
  if (published) return [blocker("The sign-in settings are the ones from the tests, which anybody can read. Run `pnpm admin:setup`.")];
  return [ready("Both sign-in settings are well formed and are not the ones from the tests.")];
}

function checkFileStore(stage: Stage): Finding[] {
  if (stage === "local" && usesLocalDatabase()) return [];
  return [
    blobToken()
      ? ready("BLOB_PRIVATE_READ_WRITE_TOKEN is well formed.")
      : blocker("BLOB_PRIVATE_READ_WRITE_TOKEN is missing or malformed, so photographs and reports do not work."),
  ];
}

/** Checks the settings now in process.env, without any connection. */
export async function checkSettings(stage: Stage): Promise<Finding[]> {
  return [...checkDatabaseAddress(stage), ...(await checkSignIn(stage)), ...checkFileStore(stage)];
}

/** The same cluster and database, whoever signs in to it. */
const place = (address = "") => address.replace(/^([^:]+:\/\/)[^@/]*@/, "$1").replace(/\?.*$/, "").toLowerCase();

/** Each stage needs a database, a store and a sign-in of its own. */
export function compareSettings(settings: Settings, other: Settings, otherFile: string): Finding[] {
  const shared = settingNames.filter((name) => {
    const [mine, theirs] = [settings[name], other[name]];
    if (!mine || !theirs) return false;
    return name === "MONGODB_URI" ? place(mine) === place(theirs) : mine === theirs;
  });
  return shared.length
    ? shared.map((name) => blocker(`${name} leads to the same place as in ${otherFile}. Give each its own.`))
    : [ready(`Nothing is shared with ${otherFile}.`)];
}

// Every made-up record of scripts/fixtures.ts and samples.ts has an ID that starts like this.
const { ObjectId } = mongoose.Types;
const demoIds = {
  $gte: new ObjectId("de3000000000000000000000"),
  $lt: new ObjectId("de3100000000000000000000"),
};

/** Opens the database and the file store. Nothing is written to either. */
export async function checkServices(stage: Stage): Promise<Finding[]> {
  await connectDatabase();
  const { db } = mongoose.connection;
  const found: Finding[] = [];
  const hosted = stage !== "local";

  const { version } = await db!.command({ buildInfo: 1 });
  const { setName, msg } = await db!.command({ hello: 1 });
  found.push(
    Number.parseInt(version) >= 7 && (setName || msg === "isdbgrid")
      ? ready(`The database answers. It is MongoDB ${version} and can save several records as one.`)
      : blocker(`MongoDB ${version} must be version 7 or newer and a replica set.`),
  );

  const { authInfo } = await db!.command({ connectionStatus: 1 });
  const roles: { role: string; db: string }[] = authInfo.authenticatedUserRoles;
  const wide = roles.some(({ role, db: on }) => role !== "readWrite" || on !== db!.databaseName);
  if (hosted) {
    found.push(
      wide || !roles.length
        ? blocker("The database user may do more than read and write this one database, or its rights cannot be read.")
        : ready("The database user may only read and write this one database."),
    );
  }

  const missing = [];
  for (const model of models) {
    const { toCreate } = await model.diffIndexes();
    if (toCreate.length) missing.push(model.collection.collectionName);
  }
  found.push(
    missing.length
      ? blocker(`Indexes are missing in: ${missing.join(", ")}. Create them as described in LAUNCH.md.`)
      : ready("Every index is in place."),
  );

  if (hosted) {
    const demo = await Promise.all([
      Gem.countDocuments({ $or: [{ _id: demoIds }, { slug: /^demo-/ }, { reference: /^SAMPLE-/ }] }),
      Category.countDocuments({ $or: [{ _id: demoIds }, { slug: /^demo-/ }] }),
      Asset.countDocuments({ _id: demoIds }),
    ]);
    const others = await Promise.all(
      models
        .filter((model) => ![Gem, Category, Asset].some((known) => known.modelName === model.modelName))
        .map((model) => model.collection.countDocuments({ _id: demoIds })),
    );
    const other = others.reduce((sum, count) => sum + count, 0);
    found.push(
      demo.some(Boolean) || other
        ? blocker(`Demo records are in this database: ${demo[0]} stones, ${demo[1]} categories, ${demo[2]} files, ${other} other records. Use a new, empty one.`)
        : ready("No demo records are in this database."),
    );
    // Asks about a file that cannot exist, which proves the key without a trace.
    const answer = await fileSize("clean/000000000000000000000000.jpg").catch(() => "refused");
    found.push(
      answer === "refused"
        ? blocker("The file store does not accept the key, or cannot be reached.")
        : ready("The file store accepts the key."),
    );
  }

  const stones = await Gem.countDocuments({ publication: "published" });
  found.push(stones ? ready(`Published stones: ${stones}.`) : owner("No stone is published."));
  const requests = await Enquiry.estimatedDocumentCount();
  if (requests) found.push(note(`Saved requests: ${requests}. Trial requests must not be there when the site opens.`));

  const saved = await StoreSettingsModel.findById(SETTINGS_ID).lean();
  const open = settingKeys.filter((key: SettingKey) => !saved?.confirmedAt?.[key]);
  found.push(
    ...open.map((key) => owner(`Not confirmed in Settings: ${settingTexts[key].label}.`)),
    ...(await findMissingContent()).map(({ key, text }) => owner(`Content "${key}": ${text}`)),
  );
  return found;
}
