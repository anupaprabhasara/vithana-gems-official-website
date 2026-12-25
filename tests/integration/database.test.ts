import net from "node:net";
import type { AddressInfo } from "node:net";
import mongoose from "mongoose";
import { afterAll, expect, test } from "vitest";
import { connectDatabase, disconnectDatabase } from "@/server/database";
import { testDatabaseUri } from "../setup/database";

afterAll(async () => {
  await disconnectDatabase();
  delete process.env.MONGODB_URI;
});

test("a missing or malformed address fails without revealing it", async () => {
  delete process.env.MONGODB_URI;
  await expect(connectDatabase()).rejects.toThrow("MONGODB_URI is missing");
  process.env.MONGODB_URI = "postgres://user:hunter2@host/db";
  const error = await connectDatabase().catch((reason: Error) => reason);
  expect(String(error)).not.toContain("hunter2");
});

test("a failed connection is retried, then shared", async () => {
  const server = net.createServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  await new Promise((resolve) => server.close(resolve));

  process.env.MONGODB_URI = `mongodb://127.0.0.1:${port}/vithana_test`;
  await expect(connectDatabase()).rejects.toThrow("ECONNREFUSED");

  process.env.MONGODB_URI = testDatabaseUri();
  const first = connectDatabase();
  expect(connectDatabase()).toBe(first);
  await first;
  expect(mongoose.connection.readyState).toBe(1);
  expect(mongoose.connection.getClient().options.maxPoolSize).toBe(5);
}, 20_000);

test("an address without a database name uses vithana, not test", async () => {
  await disconnectDatabase();
  const url = new URL(testDatabaseUri());
  url.pathname = "/";
  process.env.MONGODB_URI = url.href;
  await connectDatabase();
  expect(mongoose.connection.name).toBe("vithana");
});
