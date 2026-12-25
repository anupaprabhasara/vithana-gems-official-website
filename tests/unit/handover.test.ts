import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { adminSections } from "@/lib/admin";

const folder = path.resolve("docs/vithana");
const guide = readFileSync(path.join(folder, "OWNER-GUIDE.md"), "utf8");
const plain = (text: string) => text.replace(/\s+/g, " ");
const filesIn = (at: string, kind: RegExp) =>
  readdirSync(at, { recursive: true, encoding: "utf8" })
    .filter((name) => kind.test(name))
    .map((name) => path.join(at, name));

/** Emphasis, and labels such as "Mark as won" that the site puts together from parts. */
const notOneLabel = new Set([
  "Before you start:",
  "All your files",
  "You cannot get in?",
  "The site sends no email and no alert.",
  "It can never be changed.",
  "cover names, addresses and other personal details in it",
  "It now waits further up the page",
  "A sale recorded by mistake:",
  "The site itself sends nothing",
  "A request does not reserve the stone.",
  "Won does not sell the stone.",
  "Somebody asks you to remove their details:",
  "A testimonial.",
  "A blank cell changes nothing.",
  "bold",
  "Mark as contacted",
  "Mark as quoted",
  "Mark as won",
  "Mark as lost",
  "Mark as replied",
  "Mark as closed",
  "Mark VG-101 as sold",
]);

test("the owner's guide names buttons and menus as they are on the screen", () => {
  const code = plain(
    filesIn(path.resolve("src"), /\.tsx?$/)
      .map((file) => readFileSync(file, "utf8"))
      .join("\n"),
  );
  const labels = [...guide.matchAll(/\*\*(.+?)\*\*/g)].map(([, label]) => plain(label));
  expect(labels.length).toBeGreaterThan(80);
  const wrong = labels.filter((label) => !notOneLabel.has(label) && !code.includes(label));
  expect([...new Set(wrong)]).toEqual([]);
  const unexplained = adminSections.filter(({ label }) => !labels.includes(label));
  expect(unexplained).toEqual([]);
});

test("the documents lead to files that exist", () => {
  const missing: string[] = [];
  for (const file of filesIn(folder, /\.md$/)) {
    const text = readFileSync(file, "utf8");
    const named = [
      ...[...text.matchAll(/\]\((?!https?:|#)([^)#]+)\)/g)].map(([, to]) => to),
      ...[...text.matchAll(/src="([^"]+)"/g)].map(([, to]) => to),
      ...[...text.matchAll(/`([A-Z][A-Z-]+\.md)`/g)].map(([, to]) => to),
    ];
    for (const to of named) {
      // AGENTS.md and README.md are in the root of the project.
      if (![folder, path.resolve(".")].some((from) => existsSync(path.join(from, to)))) {
        missing.push(`${path.basename(file)}: ${to}`);
      }
    }
  }
  expect(missing).toEqual([]);
});

test("the inventory names tests and pages that exist", () => {
  const text = readFileSync(path.join(folder, "INVENTORY.md"), "utf8");
  const endings = { e2e: "spec", integration: "test", unit: "test" } as const;
  let found = 0;
  for (const [, kind, names] of text.matchAll(/\b(e2e|integration|unit) ((?:`[a-z-]+`(?:, )?)+)/g)) {
    for (const [, name] of names.matchAll(/`([a-z-]+)`/g)) {
      const file = `tests/${kind}/${name}.${endings[kind as keyof typeof endings]}.ts`;
      expect(existsSync(file), file).toBe(true);
      found++;
    }
  }
  expect(found).toBeGreaterThan(40);

  const pages = new Set(
    filesIn(path.resolve("src/app"), /page\.tsx$/).map(
      (file) =>
        `/${path.relative(path.resolve("src/app"), path.dirname(file))}`
          .replace(/\/\([^)]+\)/g, "")
          .replace(/^$/, "/"),
    ),
  );
  const named = [...text.matchAll(/`(\/[a-z[\]/-]*)`/g)].map(([, page]) => page);
  expect(named.filter((page) => !page.startsWith("/api/") && !pages.has(page))).toEqual([]);
});
