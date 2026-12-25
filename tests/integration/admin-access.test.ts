import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { getAdminAccess } from "@/server/admin/access";
import { createGem, updateGem } from "@/server/admin/gems";
import { getStockCounts } from "@/server/admin/stock";
import { Gem } from "@/server/models/gem";
import { seedDemoData } from "../../scripts/fixtures";
import { setUpTestDatabase } from "../setup/database";

const ADMIN = "user_testAdministrator";
const auth = vi.hoisted(() => vi.fn());
vi.mock("@clerk/nextjs/server", () => ({ auth }));

const signedOut = { userId: null, factorVerificationAge: null, actor: null };
const signedIn = { userId: ADMIN, factorVerificationAge: [1, 1], actor: null };

setUpTestDatabase();
beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", "pk_test_local");
  vi.stubEnv("CLERK_SECRET_KEY", "sk_test_local");
  vi.stubEnv("CLERK_ADMIN_USER_ID", ADMIN);
  auth.mockReset().mockResolvedValue(signedIn);
});
afterEach(() => vi.unstubAllEnvs());

test("only the configured administrator with a second factor is let in", async () => {
  expect(await getAdminAccess()).toBe("admin");
  for (const [session, expected] of [
    [signedOut, "signed-out"],
    [{ ...signedIn, userId: "user_someoneElse" }, "forbidden"],
    [{ ...signedIn, actor: { sub: "user_someoneElse" } }, "forbidden"],
    [{ ...signedIn, factorVerificationAge: [1, -1] }, "second-factor-missing"],
    [{ ...signedIn, factorVerificationAge: null }, "second-factor-missing"],
  ] as const) {
    auth.mockResolvedValue(session);
    expect(await getAdminAccess()).toBe(expected);
  }
});

test("any missing or malformed setting refuses everyone", async () => {
  for (const [name, value] of [
    ["NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", ""],
    ["CLERK_SECRET_KEY", ""],
    ["CLERK_ADMIN_USER_ID", ""],
    ["CLERK_ADMIN_USER_ID", "owner@example.com"],
  ]) {
    vi.stubEnv(name, value);
    expect(await getAdminAccess(), name).toBe("unconfigured");
    vi.stubEnv("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", "pk_test_local");
    vi.stubEnv("CLERK_SECRET_KEY", "sk_test_local");
    vi.stubEnv("CLERK_ADMIN_USER_ID", ADMIN);
  }
});

test("a provider failure is not treated as access", async () => {
  auth.mockRejectedValue(new Error("provider unavailable"));
  await expect(getStockCounts()).rejects.toThrow("provider unavailable");
});

test("each operation checks for itself before touching data", async () => {
  await seedDemoData();
  const gem = (await Gem.findOne({ reference: "VG-001" }).lean())!;
  const operations = [
    () => getStockCounts(),
    () => createGem({ reference: "NEW-1", slug: "new-1", name: "New" }),
    () => updateGem(String(gem._id), gem.revision, { name: "Changed" }),
  ];
  auth.mockResolvedValue(signedOut);
  for (const operation of operations) {
    await expect(operation()).rejects.toMatchObject({
      name: "AdminAccessError",
      reason: "signed-out",
    });
  }
  expect(await Gem.countDocuments({ reference: "NEW-1" })).toBe(0);
  expect(await Gem.findById(gem._id).lean()).toEqual(gem);

  auth.mockResolvedValue(signedIn);
  // The archived demo gem is not counted.
  expect(await getStockCounts()).toEqual({ available: 3, reserved: 1, sold: 1, draft: 1 });
  for (const operation of operations) await operation();
});
