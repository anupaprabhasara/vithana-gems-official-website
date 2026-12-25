import { expect, test, vi } from "vitest";
import { logFailure } from "@/server/log";

test("a logged failure names the kind and place, never what was being saved", () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  // Words that no folder has: the places in the code are logged with their path.
  const secret = "visitor@example.com\n    at seaside with +94 77 123 4567";
  const error = Object.assign(new Error(`E11000 dup key: { email: "${secret}" }`), {
    code: 11000,
    keyValue: { email: secret },
  });
  logFailure("Something failed.", error);
  // Some libraries change the message after the stack was made.
  error.message = "changed";
  logFailure("Something failed.", error);
  logFailure("Something failed.", null);
  const written = JSON.stringify(log.mock.calls);
  expect(written).not.toMatch(/visitor|example\.com|seaside|\+94/);
  expect(log.mock.calls[0]).toMatchObject([
    "Something failed.",
    { name: "Error", code: 11000, at: expect.arrayContaining([expect.stringContaining("log.test.ts")]) },
  ]);
  log.mockRestore();
});
