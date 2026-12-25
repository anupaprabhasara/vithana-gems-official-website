import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, inject } from "vitest";
import { disconnectDatabase } from "@/server/database";
import { resetDatabase } from "../../scripts/fixtures";

/** The address of a database used by one test file only. */
export function testDatabaseUri(): string {
  const url = new URL(inject("mongoAddress"));
  url.pathname = `/vithana_test_${randomBytes(4).toString("hex")}`;
  return url.href;
}

/** A database and a media folder of its own for one test file. */
export function setUpTestDatabase() {
  beforeAll(() => {
    process.env.LOCAL_MEDIA_DIR = mkdtempSync(path.join(os.tmpdir(), "vithana-media-"));
    process.env.MONGODB_URI = testDatabaseUri();
  });
  afterAll(async () => {
    await resetDatabase();
    await disconnectDatabase();
    rmSync(process.env.LOCAL_MEDIA_DIR!, { recursive: true, force: true });
    delete process.env.LOCAL_MEDIA_DIR;
    delete process.env.MONGODB_URI;
  });
}
