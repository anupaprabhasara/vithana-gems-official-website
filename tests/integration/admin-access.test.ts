import { beforeAll, beforeEach, expect, test, vi } from "vitest";
import { getAdminAccess } from "@/server/admin/access";
import { hashPassword, newTotpSecret, totpCode, totpStep } from "@/server/admin/credentials";
import { createGem, updateGem } from "@/server/admin/gems";
import { endSession, startSession } from "@/server/admin/session";
import { getStockCounts } from "@/server/admin/stock";
import { AdminSession } from "@/server/models/admin-session";
import { Gem } from "@/server/models/gem";
import { RateCount } from "@/server/models/rate-count";
import { withinHourlyLimit } from "@/server/rate-limit";
import { seedDemoData } from "../../scripts/fixtures";
import { setUpTestDatabase } from "../setup/database";

type Cookie = { value: string; httpOnly?: boolean; secure?: boolean; sameSite?: string };
const browser = vi.hoisted(() => ({
  cookies: new Map<string, unknown>(),
  headers: new Headers(),
}));
vi.mock("next/headers", () => ({
  headers: async () => browser.headers,
  cookies: async () => ({
    get: (name: string) => browser.cookies.get(name),
    set: (name: string, value: string, options: object) =>
      browser.cookies.set(name, { value, ...options }),
    delete: (name: string) => browser.cookies.delete(name),
  }),
}));

const PASSWORD = "test-only-password";
const secret = newTotpSecret();
const code = (offset = 0) => totpCode(secret, totpStep(Date.now()) + offset);
const cookie = () => browser.cookies.get("vithana_admin") as Cookie | undefined;

setUpTestDatabase();
beforeAll(async () => {
  await seedDemoData();
});
beforeEach(async () => {
  vi.stubEnv("ADMIN_PASSWORD_HASH", (hash ??= await hashPassword(PASSWORD)));
  vi.stubEnv("ADMIN_TOTP_SECRET", secret);
  browser.cookies.clear();
  browser.headers = new Headers({
    origin: "https://shop.test",
    "x-forwarded-for": "203.0.113.1",
  });
  await AdminSession.collection.deleteMany({});
  await RateCount.collection.deleteMany({});
});
let hash: string | undefined;

test("the password and a fresh code open a session, and signing out ends it", async () => {
  expect(await getAdminAccess()).toBe("signed-out");
  expect(await startSession(PASSWORD, code())).toBe("signed-in");
  expect(await getAdminAccess()).toBe("admin");
  expect(cookie()).toMatchObject({ httpOnly: true, secure: true, sameSite: "lax" });
  // A copy of the database holds nothing that could be used as a cookie.
  expect(JSON.stringify(await AdminSession.find().lean())).not.toContain(cookie()!.value);

  const kept = cookie();
  await endSession();
  expect(cookie()).toBeUndefined();
  browser.cookies.set("vithana_admin", kept);
  expect(await getAdminAccess()).toBe("signed-out");
});

test("one factor alone, or a used code, is refused", async () => {
  expect(await startSession("wrong", code())).toBe("wrong");
  expect(await startSession(PASSWORD, "000000x")).toBe("wrong");
  expect(await startSession(PASSWORD, code(9))).toBe("wrong");
  const used = code();
  expect(await startSession(PASSWORD, used)).toBe("signed-in");
  await endSession();
  expect(await startSession(PASSWORD, used)).toBe("wrong");
  expect(await getAdminAccess()).toBe("signed-out");
});

test("attempts are limited, and a stranger cannot lock the owner out", async () => {
  for (let attempt = 0; attempt < 10; attempt++) await startSession("wrong", "000000");
  expect(await startSession(PASSWORD, code())).toBe("too-many");
  browser.headers.set("x-forwarded-for", "203.0.113.2");
  expect(await startSession(PASSWORD, code())).toBe("signed-in");
});

test("codes cannot be guessed from many addresses with a stolen password", async () => {
  // Eighteen earlier guesses, without the slow password check of each.
  for (let guess = 0; guess < 18; guess++) await withinHourlyLimit("sign-in-code", 20);
  expect(await startSession(PASSWORD, "none")).toBe("wrong");
  browser.headers.set("x-forwarded-for", "198.51.100.1");
  const last = code();
  expect(await startSession(PASSWORD, last)).toBe("signed-in");
  browser.headers.set("x-forwarded-for", "198.51.100.2");
  expect(await startSession(PASSWORD, code(1))).toBe("wrong");
});

test("an expired session, or one from before a change of credentials, is refused", async () => {
  await startSession(PASSWORD, code());
  vi.stubEnv("ADMIN_TOTP_SECRET", newTotpSecret());
  expect(await getAdminAccess()).toBe("signed-out");
  vi.stubEnv("ADMIN_TOTP_SECRET", secret);
  expect(await getAdminAccess()).toBe("admin");
  await AdminSession.updateMany({}, { $set: { expiresAt: new Date(Date.now() - 1) } });
  expect(await getAdminAccess()).toBe("signed-out");
});

test("a missing or malformed setting refuses everyone", async () => {
  await startSession(PASSWORD, code());
  for (const [name, value] of [
    ["ADMIN_PASSWORD_HASH", ""],
    ["ADMIN_PASSWORD_HASH", PASSWORD],
    ["ADMIN_TOTP_SECRET", ""],
    ["ADMIN_TOTP_SECRET", "short"],
  ]) {
    const before = process.env[name];
    vi.stubEnv(name, value);
    expect(await getAdminAccess(), name).toBe("unconfigured");
    expect(await startSession(PASSWORD, code(1))).toBe("wrong");
    vi.stubEnv(name, before);
  }
});

test("a database failure is not treated as access", async () => {
  await startSession(PASSWORD, code());
  vi.spyOn(AdminSession, "exists").mockRejectedValueOnce(new Error("offline"));
  await expect(getStockCounts()).rejects.toThrow("offline");
});

test("each operation checks for itself before touching data", async () => {
  const gem = (await Gem.findOne({ reference: "VG-001" }).lean())!;
  const operations = [
    () => getStockCounts(),
    () => createGem({ reference: "NEW-1", slug: "new-1", name: "New" }),
    () => updateGem(String(gem._id), gem.revision, { name: "Changed" }),
  ];
  for (const operation of operations) {
    await expect(operation()).rejects.toMatchObject({
      name: "AdminAccessError",
      reason: "signed-out",
    });
  }
  expect(await Gem.countDocuments({ reference: "NEW-1" })).toBe(0);
  expect(await Gem.findById(gem._id).lean()).toEqual(gem);

  await startSession(PASSWORD, code());
  // The archived demo gem is not counted.
  expect(await getStockCounts()).toEqual({ available: 3, reserved: 1, sold: 1, draft: 1 });
  for (const operation of operations) await operation();
});
