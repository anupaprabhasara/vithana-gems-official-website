import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";
import mongoose from "mongoose";
import { connectDatabase } from "@/server/database";
import { blobToken } from "@/server/env";
import { fileSize, removeFile } from "@/server/media/storage";
import { Asset } from "@/server/models/asset";
import { Transfer } from "@/server/models/transfer";
import { applySettings, readSettings } from "./config-rules";
import { sideBySide } from "./fixtures";

// The online trial: the sample shop in a database of its own, beside the real one. Its
// files are in the same Blob store as the real ones, so nothing here ever looks at the
// store itself. It only touches the files that the trial database names.

export const TRIAL_DATABASE = "vithana_sample";
export const TRIAL_FILE = ".env.trial.private";

/** A message that is safe to show: it never quotes a setting. */
export class TrialError extends Error {}

/** Throws unless the address leads to the trial database on another computer. */
export function assertTrialAddress(uri: string | undefined): void {
  // Several hosts in one address are allowed, which URL cannot read.
  const [, hosts = "", name] =
    /^mongodb(?:\+srv)?:\/\/(?:[^@/]*@)?([^/?#]+)\/([^?#]*)/.exec(uri ?? "") ?? [];
  const local = hosts
    .split(",")
    .some((host) => /^(localhost|127\.[\d.]+|0\.0\.0\.0|\[.*\])(:\d+)?$/i.test(host));
  if (name !== TRIAL_DATABASE || local) {
    throw new TrialError(
      `Refused: the trial only uses an online database that is named exactly ${TRIAL_DATABASE}.`,
    );
  }
}

/** Looks at the name in the address, and then at the name of the open connection. */
export async function openTrialDatabase(): Promise<void> {
  assertTrialAddress(process.env.MONGODB_URI);
  await connectDatabase();
  if (mongoose.connection.db?.databaseName !== TRIAL_DATABASE) {
    throw new TrialError(`Refused: the open connection does not lead to ${TRIAL_DATABASE}.`);
  }
}

/**
 * Puts the settings of the trial in place of any others, also of those in the shell.
 * An empty one stays set, so that Next.js does not take it from .env.local instead.
 */
export function applyTrialSettings(file = TRIAL_FILE): void {
  if (!existsSync(file)) {
    throw new TrialError(`${file} does not exist. Make it with: pnpm db:trial setup`);
  }
  const settings = readSettings(file);
  applySettings(settings);
  for (const [name, value] of Object.entries(settings)) process.env[name] = value ?? "";
  assertTrialAddress(process.env.MONGODB_URI);
  if (!blobToken()) {
    throw new TrialError(
      `BLOB_PRIVATE_READ_WRITE_TOKEN is missing or malformed in ${file}, so there is no place for photographs. ` +
        'Follow "Setting up Vercel Blob" in docs/vithana/MEDIA.md, put the key in that file and try again.',
    );
  }
}

/** The same settings with another database name. Nothing else changes. */
export function trialEnvironment(source: string): string {
  let found = 0;
  const copy = source.replace(
    /^(\s*(?:export\s+)?MONGODB_URI\s*=\s*["'`]?mongodb(?:\+srv)?:\/\/[^/?#\s"'`]+)(?:\/[^?#\s"'`]*)?/gm,
    (_, start: string) => {
      found += 1;
      return `${start}/${TRIAL_DATABASE}`;
    },
  );
  if (found !== 1) throw new TrialError("The settings must hold exactly one MONGODB_URI with a MongoDB address.");
  assertTrialAddress(parseEnv(copy).MONGODB_URI);
  return copy;
}

/** Makes the trial's file from .env.local. An existing one is never replaced. */
export function createTrialSettings(from = ".env.local"): void {
  if (existsSync(TRIAL_FILE)) throw new TrialError(`${TRIAL_FILE} is already there. It was not changed.`);
  if (!existsSync(from)) throw new TrialError(`${from} does not exist, so there is nothing to copy.`);
  try {
    execFileSync("git", ["check-ignore", "--quiet", TRIAL_FILE], { stdio: "ignore" });
  } catch {
    throw new TrialError(`Refused: Git does not ignore ${TRIAL_FILE}, so it could be published by mistake.`);
  }
  writeFileSync(TRIAL_FILE, trialEnvironment(readFileSync(from, "utf8")), { mode: 0o600, flag: "wx" });
}

/** What the site itself calls its files. Anything else in a record is left alone. */
const FILE_KEY = /^(originals|clean|imports)\/[a-f0-9]{24}\.[a-z]{3,4}$/;

/** Every file that the trial database names, uploads and imports of the trial included. */
async function namedFiles(): Promise<string[]> {
  const [assets, transfers] = await Promise.all([
    Asset.find().select({ storageKey: 1, cleanKey: 1 }).lean(),
    Transfer.find().select({ storageKey: 1 }).lean(),
  ]);
  const keys = [
    // The cleaned copy is written just before the record names it. See `media/complete.ts`.
    ...assets.flatMap(({ _id, storageKey, cleanKey }) => [storageKey, cleanKey ?? `clean/${_id}.jpg`]),
    ...transfers.map(({ storageKey }) => storageKey),
  ];
  return [...new Set(keys.filter((key) => key !== null))];
}

/**
 * Deletes the trial's files and then its records. After any failure the records stay,
 * because only they know the names of the files that are left.
 */
export async function clearTrial(): Promise<{ deleted: number; left: string[] }> {
  await openTrialDatabase();
  const left: string[] = [];
  let deleted = 0;
  await sideBySide(await namedFiles(), async (key) => {
    try {
      if (!FILE_KEY.test(key)) throw new Error("Not a name that the site gives");
      if ((await fileSize(key)) === null) return;
      await removeFile(key);
      deleted += 1;
    } catch {
      left.push(key);
    }
  });
  if (!left.length) {
    for (const collection of await mongoose.connection.db!.collections()) {
      if (!collection.collectionName.startsWith("system.")) await collection.deleteMany({});
    }
  }
  return { deleted, left: left.sort() };
}
