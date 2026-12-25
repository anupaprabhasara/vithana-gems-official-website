import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, inject } from "vitest";
import { disconnectDatabase } from "@/server/database";
import { resetDatabase } from "../../scripts/fixtures";

/** The address of a database used by one test file only. */
export function testDatabaseUri(): string {
  const url = new URL(inject("mongoAddress"));
  url.pathname = `/vithana_test_${randomBytes(4).toString("hex")}`;
  return url.href;
}

/** A database of its own for one test file. */
export function setUpTestDatabase() {
  beforeAll(() => {
    process.env.MONGODB_URI = testDatabaseUri();
  });
  afterAll(async () => {
    await resetDatabase();
    await disconnectDatabase();
    delete process.env.MONGODB_URI;
  });
}
