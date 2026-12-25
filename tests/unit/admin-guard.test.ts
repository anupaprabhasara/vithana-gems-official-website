import { globSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { adminSections } from "@/lib/admin";

const src = path.resolve(import.meta.dirname, "../../src");
const files = globSync("**/*.{ts,tsx}", { cwd: src }).map((name) => ({
  name,
  code: readFileSync(path.join(src, name), "utf8"),
}));
const named = (pattern: RegExp) => files.filter(({ name }) => pattern.test(name));

/** The start of each exported function, up to the end of its first statement. */
const openings = (code: string) =>
  code.split(/^export (?:default )?(?:async )?(?=function |const \w+ = async)/m).slice(1);
const firstCall = (guard: string) =>
  new RegExp(`\\{\\s*(?://[^\\n]*\\s*)*await ${guard}\\(\\);`);

test("every administrator operation starts with the guard", () => {
  const operations = named(/^server\/admin\/(?!access|session|credentials|route)/);
  expect(operations.length).toBeGreaterThan(0);
  for (const { name, code } of operations) {
    for (const opening of openings(code)) {
      // Pure helpers are synchronous and read nothing.
      if (!/Promise<|async/.test(opening.split("{\n")[0])) continue;
      expect(opening, name).toMatch(firstCall("requireAdmin"));
    }
  }
});

test("every admin page starts with the guard", () => {
  const pages = named(/^app\/admin\/\(signed-in\)\/.*(page|layout)\.tsx$/);
  expect(pages.length).toBeGreaterThan(1);
  for (const { name, code } of pages) {
    const body = openings(code).join("");
    expect(body, name).toMatch(firstCall("requireAdminPage"));
  }
  // Nothing but the sign-in page may sit outside the guarded group.
  const outside = named(/^app\/admin\/(?!\(signed-in\)).*(page|route)\.tsx?$/);
  expect(outside.map(({ name }) => name)).toEqual(["app/admin/sign-in/page.tsx"]);
});

test("every admin address goes through the guard", () => {
  const routes = named(/^app\/api\/admin\/.*route(\.dev)?\.ts$/);
  expect(routes.length).toBeGreaterThan(5);
  for (const { name, code } of routes) {
    const exported = code.match(/^export (?!type |const maxDuration = ).*/gm) ?? [];
    expect(exported.length, name).toBeGreaterThan(0);
    for (const line of exported) {
      expect(line, name).toMatch(/^export const (GET|POST|PUT|PATCH|DELETE) = adminRoute\(/);
    }
  }
});

test("every admin action starts with the guard", () => {
  const entries = files.filter(
    ({ name, code }) =>
      // Signing in and out are the only actions open to everyone.
      /^(app|components)\/admin\/(?!sign-in\/)/.test(name) && /^"use server"/.test(code),
  );
  expect(entries.length).toBeGreaterThan(0);
  for (const { name, code } of entries) {
    for (const opening of openings(code)) {
      expect(opening, name).toMatch(firstCall("requireAdmin"));
    }
  }
});

test("the storefront does not import the admin area", () => {
  const storefront = files.filter(
    ({ name }) => !/^((app|components|server)\/admin\/|app\/api\/admin\/)/.test(name),
  );
  for (const { name, code } of storefront) {
    expect(code, name).not.toMatch(/from "[^"]*\/admin\//);
  }
});

test("only sections with a page are offered", () => {
  for (const { href } of adminSections) {
    const page = path.join("app/admin/(signed-in)", href.replace("/admin", ""), "page.tsx");
    expect(files.map(({ name }) => name)).toContain(page);
  }
});
