import { expect, test } from "vitest";
import { formatDecimal, parseDecimal } from "@/lib/decimal";
import { formatCarats, formatMillimetres } from "@/lib/gem";
import { formatMoney, parseMoney } from "@/lib/money";

test.each([
  ["850.00", 85_000],
  ["265000", 26_500_000],
  ["0.01", 1],
  ["0.1", 10],
  // Floating point gives 110.00000000000001, 56.99999999999999 and 100.49999999999999.
  ["1.10", 110],
  ["0.57", 57],
  ["1.005", null],
  ["90071992547409.91", Number.MAX_SAFE_INTEGER],
  ["90071992547409.92", null],
])("reads the amount %s exactly", (text, minor) => {
  expect(parseMoney(text)).toBe(minor);
});

test.each(["", " ", "0", "0.00", "-1", "+1", "1e3", "1,000", ".5", "5.", "1.234", "NaN", "٣"])(
  "rejects the amount %j instead of rounding or guessing",
  (text) => expect(parseMoney(text)).toBeNull(),
);

test("prices are formatted without rounding or locale differences", () => {
  expect(formatMoney(85_000, "USD")).toBe("USD 850.00");
  expect(formatMoney(26_500_000, "LKR")).toBe("LKR 265,000.00");
  expect(formatMoney(1, "USD")).toBe("USD 0.01");
  expect(formatMoney(Number.MAX_SAFE_INTEGER, "USD")).toBe(
    "USD 90,071,992,547,409.91",
  );
  expect(() => formatMoney(1.5, "USD")).toThrow(RangeError);
});

test("measurements keep three exact decimal places", () => {
  expect(parseDecimal("1.525", 3)).toBe(1525);
  expect(parseDecimal("1.5255", 3)).toBeNull();
  expect(formatDecimal(1525, 3)).toBe("1.525");
  expect(formatCarats(1520)).toBe("1.52 ct");
  expect(formatCarats(1000)).toBe("1.00 ct");
  expect(formatMillimetres(5905)).toBe("5.905 mm");
});
