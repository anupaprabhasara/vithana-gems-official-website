import { expect, test } from "vitest";
import {
  hashPassword,
  matchTotp,
  newPassword,
  newTotpSecret,
  totpCode,
  totpStep,
  verifyPassword,
} from "@/server/admin/credentials";
import { adminCredentials } from "@/server/env";

test("codes match the published examples of RFC 6238", () => {
  // The ASCII key "12345678901234567890" in base32.
  const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
  for (const [seconds, code] of [
    [59, "287082"],
    [1111111109, "081804"],
    [1111111111, "050471"],
    [1234567890, "005924"],
    [2000000000, "279037"],
    [20000000000, "353130"],
  ] as const) {
    expect(totpCode(secret, totpStep(seconds * 1000))).toBe(code);
  }
});

test("a code is accepted one step early or late, and no further", () => {
  const secret = newTotpSecret();
  const now = Date.UTC(2026, 0, 1);
  const step = totpStep(now);
  for (const offset of [-1, 0, 1]) {
    expect(matchTotp(secret, totpCode(secret, step + offset), now)).toBe(step + offset);
  }
  for (const code of [totpCode(secret, step + 5), "", "12345", "1234567", "abcdef"]) {
    expect(matchTotp(secret, code, now)).toBeNull();
  }
});

test("only the right password matches its hash", async () => {
  const password = newPassword();
  const hash = await hashPassword(password);
  expect(await verifyPassword(password, hash)).toBe(true);
  expect(await verifyPassword(`${password}x`, hash)).toBe(false);
  expect(await verifyPassword("", hash)).toBe(false);
  expect(await hashPassword(password)).not.toBe(hash);
  // The values fit .env files and are the ones that the site accepts.
  expect(hash).not.toContain("$");
  process.env.ADMIN_PASSWORD_HASH = hash;
  process.env.ADMIN_TOTP_SECRET = newTotpSecret();
  expect(adminCredentials()).toMatchObject({ passwordHash: hash });
  delete process.env.ADMIN_PASSWORD_HASH;
  delete process.env.ADMIN_TOTP_SECRET;
});
