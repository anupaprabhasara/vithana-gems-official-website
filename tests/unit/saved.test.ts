import { expect, test } from "vitest";
import { formatSaved, parseSaved, savedLimits, withReference } from "@/lib/saved";

test("a stored list comes back as it was", () => {
  const list = ["VG-002", "VG-001"];
  expect(parseSaved("wishlist", formatSaved(list))).toEqual(list);
});

test("damaged values never break a list", () => {
  for (const text of [
    null, "", "{", "null", "[]", "7", '"VG-001"', "{}",
    '{"version":1}', '{"version":1,"references":"VG-001"}',
    '{"version":2,"references":["VG-001"]}',
  ]) {
    expect(parseSaved("wishlist", text), String(text)).toEqual([]);
  }
  const mixed = { version: 1, references: ["VG-001", 5, null, "<b>", "vg-1", "VG-001", "X".repeat(41), "VG-002"] };
  expect(parseSaved("wishlist", JSON.stringify(mixed))).toEqual(["VG-001", "VG-002"]);
  const many = formatSaved(Array.from({ length: 99 }, (_, index) => `VG-${index}`));
  expect(parseSaved("compare", many)).toHaveLength(4);
  expect(parseSaved("wishlist", many)).toHaveLength(savedLimits.wishlist);
});

test("a list takes each stone once, up to its limit, at the wanted place", () => {
  const four = ["A", "B", "C", "D"];
  expect(withReference("compare", four, "E")).toBeNull();
  expect(withReference("compare", four, "B")).toEqual(four);
  expect(withReference("wishlist", four, "E", 1)).toEqual(["A", "E", "B", "C", "D"]);
  expect(withReference("wishlist", [], "E", 9)).toEqual(["E"]);
});
