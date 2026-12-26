import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseEnv } from "node:util";
import { afterEach, expect, test } from "vitest";
import { applySettings, settingNames } from "../../scripts/config-rules";
import { LOCAL_URI } from "../../scripts/local-database";
import { applyTrialSettings, assertTrialAddress, trialEnvironment } from "../../scripts/trial-database";

const folder = mkdtempSync(path.join(os.tmpdir(), "vithana-trial-"));
afterEach(() => applySettings({}));
const online = (name: string) => `mongodb+srv://user:s3cret@cluster.example.net${name}`;

test("the trial accepts one online database name and no other", () => {
  for (const uri of [
    online("/vithana_sample"),
    online("/vithana_sample?retryWrites=true&w=majority"),
    "mongodb://user:s3cret@one.example.net:27017,two.example.net:27017/vithana_sample?tls=true",
  ]) {
    expect(() => assertTrialAddress(uri), uri).not.toThrow();
  }
  for (const uri of [
    undefined,
    "",
    "vithana_sample",
    // No name means "vithana", which is the shop itself.
    online(""), online("/"), online("/?appName=vithana_sample"), online("?x=/vithana_sample"),
    online("/vithana"), online("/vithana_live"), online("/vithana_preview"),
    online("/vithana_dev"), online("/vithana_test"),
    online("/vithana_sample2"), online("/vithana_samples"), online("/my_vithana_sample"),
    online("/Vithana_Sample"), online("/vithana_sample/"), online("/vithana_sample%20"),
    "postgres://user:s3cret@cluster.example.net/vithana_sample",
    LOCAL_URI,
    "mongodb://127.0.0.1:27117/vithana_sample?replicaSet=vithana",
    "mongodb://localhost/vithana_sample",
    "mongodb://[::1]:27117/vithana_sample",
    "mongodb://user:s3cret@one.example.net,127.0.0.1:27117/vithana_sample",
  ]) {
    expect(() => assertTrialAddress(uri), uri).toThrow(/^Refused: the trial only uses/);
  }
});

test("the trial's settings differ from the others in the database name alone", () => {
  const rest = "\n# A note: mongodb is not named here\nADMIN_PASSWORD_HASH=scrypt:a:b\nBLOB_PRIVATE_READ_WRITE_TOKEN=\"key\"\n";
  for (const [before, after] of [
    [online(""), online("/vithana_sample")],
    [online("/"), online("/vithana_sample")],
    [online("/?appName=x"), online("/vithana_sample?appName=x")],
    [online("/vithana_live?appName=x&w=1"), online("/vithana_sample?appName=x&w=1")],
  ]) {
    for (const quote of ["", '"', "'"]) {
      const copy = trialEnvironment(`MONGODB_URI=${quote}${before}${quote}${rest}`);
      expect(copy).toBe(`MONGODB_URI=${quote}${after}${quote}${rest}`);
      expect(parseEnv(copy).MONGODB_URI).toBe(after);
    }
  }
  expect(() => trialEnvironment(rest)).toThrow("exactly one MONGODB_URI");
  expect(() => trialEnvironment(`MONGODB_URI=${online("")}\nMONGODB_URI=${online("")}`)).toThrow("exactly one");
  expect(() => trialEnvironment(`MONGODB_URI=${LOCAL_URI}`)).toThrow("Refused");
});

test("the trial's file wins over the shell, and nothing is taken from elsewhere", () => {
  const file = path.join(folder, "settings");
  const token = ["vercel", "blob", "rw", "store", "key"].join("_");
  const write = (uri: string, more = "") => writeFileSync(file, `MONGODB_URI=${uri}\n${more}`);
  for (const name of settingNames) process.env[name] = "from the shell";

  write(online("/vithana_sample"), `BLOB_PRIVATE_READ_WRITE_TOKEN=${token}`);
  applyTrialSettings(file);
  expect(process.env).toMatchObject({
    MONGODB_URI: online("/vithana_sample"),
    BLOB_PRIVATE_READ_WRITE_TOKEN: token,
    // Empty and not missing, or Next.js would look in .env.local.
    ADMIN_PASSWORD_HASH: "",
    ADMIN_TOTP_SECRET: "",
  });
  write(online("/vithana_live"), `BLOB_PRIVATE_READ_WRITE_TOKEN=${token}`);
  expect(() => applyTrialSettings(file)).toThrow("Refused");
  write(online("/vithana_sample"));
  expect(() => applyTrialSettings(file)).toThrow("BLOB_PRIVATE_READ_WRITE_TOKEN is missing");
  expect(() => applyTrialSettings(path.join(folder, "none"))).toThrow("does not exist");
  rmSync(folder, { recursive: true });
});
