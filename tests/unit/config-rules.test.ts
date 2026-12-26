import { globSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, expect, test } from "vitest";
import { hashPassword, newPassword, newTotpSecret } from "@/server/admin/credentials";
import {
  applySettings,
  checkDatabaseAddress,
  checkSettings,
  compareSettings,
  readSettings,
  settingNames,
  type Finding,
} from "../../scripts/config-rules";
import { TEST_PASSWORD, TEST_TOTP_SECRET } from "../setup/admin";

const root = path.resolve(import.meta.dirname, "../..");
afterEach(() => applySettings({}));

const good = {
  MONGODB_URI: "mongodb+srv://site:s3cretvalue@cluster.example.mongodb.net/vithana_live?appName=x",
  ADMIN_PASSWORD_HASH: await hashPassword(newPassword()),
  ADMIN_TOTP_SECRET: newTotpSecret(),
  BLOB_PRIVATE_READ_WRITE_TOKEN: "vercel_blob_rw_abc123_def456",
};
const blockers = (found: Finding[]) =>
  found.filter(({ level }) => level === "blocker").map(({ text }) => text).join("\n");
const check = async (change: object) => {
  applySettings({ ...good, ...change });
  return blockers(await checkSettings("live"));
};

test("the four settings are exactly those that the site and the template name", () => {
  const names = readFileSync(path.join(root, ".env.example"), "utf8").match(/^[A-Z_]+(?==)/gm);
  expect(names).toEqual([...settingNames]);
  const used = new Set<string>();
  for (const file of globSync("src/**/*.{ts,tsx}", { cwd: root })) {
    const code = readFileSync(path.join(root, file), "utf8");
    for (const [, name] of code.matchAll(/process\.env\.([A-Z_]+)/g)) used.add(name);
    // Read as an object in this one file only, by the names of its schemas.
    if (/process\.env(?!\.[A-Z])/.test(code)) expect(file).toBe(path.join("src", "server", "env.ts"));
  }
  used.delete("NODE_ENV");
  for (const name of used) expect(settingNames).toContain(name);
});

test("complete settings pass, and nothing in the answer quotes them", async () => {
  expect(await check({})).toBe("");
  const said = JSON.stringify([
    ...(await checkSettings("live")),
    ...compareSettings(good, good, "another file"),
  ]);
  for (const value of [...Object.values(good), "s3cretvalue", "cluster.example"]) {
    expect(said).not.toContain(value);
  }
});

test("a hosted site refuses local, open and shared databases", () => {
  const uri = (MONGODB_URI?: string, stage: "preview" | "live" = "live") => {
    applySettings({ MONGODB_URI });
    return blockers(checkDatabaseAddress(stage));
  };
  expect(uri(undefined)).toContain("missing");
  expect(uri("postgres://a:b@host/db")).toContain("not a MongoDB address");
  expect(uri("mongodb://127.0.0.1:27117/vithana_dev?replicaSet=vithana")).toContain("this computer");
  expect(uri("mongodb://a:b@one.example,two.example/vithana_live")).toContain("encrypted");
  expect(uri("mongodb://a:b@one.example,two.example/vithana_live?tls=true")).toBe("");
  expect(uri("mongodb+srv://a:b@one.example/vithana_live?tls=false")).toContain("encrypted");
  expect(uri("mongodb+srv://a:<db_password>@one.example/vithana_live")).toContain("placeholder");
  expect(uri("mongodb+srv://one.example/vithana_live")).toContain("no user name");
  expect(uri("mongodb+srv://a:b@one.example/?appName=x")).toContain("names no database");
  for (const name of ["vithana_dev", "vithana_test_1", "vithana_preview", "vithana_sample", "vithana_dev_restore"]) {
    expect(uri(`mongodb+srv://a:b@one.example/${name}`), name).toContain("not meant for the live site");
  }
  expect(uri(good.MONGODB_URI, "preview")).toContain("not meant for the preview site");
});

test("test credentials and missing keys stop a hosted site", async () => {
  expect(await check({ ADMIN_TOTP_SECRET: TEST_TOTP_SECRET })).toContain("from the tests");
  expect(await check({ ADMIN_PASSWORD_HASH: await hashPassword(TEST_PASSWORD) })).toContain("from the tests");
  expect(await check({ ADMIN_PASSWORD_HASH: "password" })).toContain("nobody can sign in");
  expect(await check({ BLOB_PRIVATE_READ_WRITE_TOKEN: undefined })).toContain("photographs and reports");
  // On this computer none of these is needed.
  const local = { MONGODB_URI: "mongodb://127.0.0.1:27117/vithana_dev?replicaSet=vithana" };
  applySettings(local);
  expect(blockers(await checkSettings("local"))).toBe("");
});

test("each stage needs a place of its own", () => {
  const other = { ...good, MONGODB_URI: good.MONGODB_URI.replace("site:s3cretvalue", "second:user") };
  expect(blockers(compareSettings(good, other, "x")).split("\n")).toHaveLength(4);
  expect(blockers(compareSettings(good, { MONGODB_URI: good.MONGODB_URI.replace("_live", "_preview") }, "x"))).toBe("");
});

test("a file is read alone, without what the shell holds", () => {
  const folder = mkdtempSync(path.join(os.tmpdir(), "vithana-config-"));
  try {
    const file = path.join(folder, "settings");
    writeFileSync(file, `# note\nMONGODB_URI="mongodb://a"\nADMIN_TOTP_SECRET=\nOTHER=1\n`);
    process.env.ADMIN_TOTP_SECRET = "from the shell";
    applySettings(readSettings(file));
    expect(process.env.MONGODB_URI).toBe("mongodb://a");
    expect(process.env.ADMIN_TOTP_SECRET).toBeUndefined();
    expect(process.env.OTHER).toBeUndefined();
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
