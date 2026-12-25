import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { expect, test } from "vitest";
import { serviceEnvNames } from "../setup/service-env";

const root = path.resolve(import.meta.dirname, "../..");

test("tests cannot reach a remote service", async () => {
  await expect(fetch("https://vithanagems.com")).rejects.toMatchObject({
    cause: { message: "Tests may not connect to vithanagems.com" },
  });
});

test("tests can reach a local service", async () => {
  const server = http.createServer((_request, response) => response.end("ok"));
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const { port } = server.address() as AddressInfo;
    const response = await fetch(`http://127.0.0.1:${port}`);
    expect(await response.text()).toBe("ok");
  } finally {
    server.close();
  }
});

test("service credentials are absent while testing", () => {
  expect(serviceEnvNames()).toContain("MONGODB_URI");
  for (const name of serviceEnvNames()) expect(process.env[name]).toBeUndefined();
});

test(".env.example holds names only", () => {
  const lines = readFileSync(path.join(root, ".env.example"), "utf8").split("\n");
  for (const line of lines) expect(line).toMatch(/^(#.*|[A-Z][A-Z0-9_]*=)?$/);
});

test("Git ignores local environment files but keeps the template", () => {
  const repo = mkdtempSync(path.join(os.tmpdir(), "vithana-ignore-"));
  try {
    copyFileSync(path.join(root, ".gitignore"), path.join(repo, ".gitignore"));
    execFileSync("git", ["init", "-q"], { cwd: repo });
    const ignored = execFileSync(
      "git",
      ["check-ignore", "--stdin"],
      {
        cwd: repo,
        encoding: "utf8",
        input: ".env\n.env.local\n.env.production\n.env.example\n",
      },
    );
    expect(ignored.trim().split("\n")).toEqual([
      ".env",
      ".env.local",
      ".env.production",
    ]);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test("the prompt pack is outside public and excluded from uploads", () => {
  expect(existsSync(path.join(root, "public/.claude"))).toBe(false);
  const ignore = readFileSync(path.join(root, ".vercelignore"), "utf8");
  expect(ignore.split("\n")).toEqual(expect.arrayContaining([".claude", "docs"]));
});
