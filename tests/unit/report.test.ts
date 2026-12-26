import { expect, test } from "vitest";
import { lastDays, perHundred, rateText, readPeriod, waitText } from "@/lib/report";
import { privacyDraft } from "@/lib/starting-pages";

const today = "2026-12-25";
const read = (from?: string, to?: string) => readPeriod({ from, to }, today);

test("a period is whole days, never in the future and at most a year", () => {
  expect(lastDays(7, today)).toEqual({ from: "2026-12-19", to: today });
  const usual = { from: "2026-11-26", to: today, shortened: false };
  expect(read()).toEqual(usual);
  expect(read("nonsense", "2026-02-30")).toEqual(usual);
  expect(read("2027-01-01", "2027-02-01")).toEqual(usual);
  // A year with a missing digit, which has no year before it to count from.
  expect(read("0000-01-01", "0000-01-10")).toEqual(usual);
  expect(read("2026-12-01", "2027-02-01")).toMatchObject({ from: "2026-12-01", to: today });
  expect(read("2026-03-31", "2026-03-01")).toMatchObject({ from: "2026-03-01", to: "2026-03-31" });
  expect(read(undefined, "2026-03-30")).toMatchObject({ from: "2026-03-01", to: "2026-03-30" });
  expect(read("2020-01-01")).toEqual({ from: "2025-12-25", to: today, shortened: true });
});

test("rates say when there is nothing to divide by", () => {
  expect(rateText(perHundred(10, 200))).toBe("5");
  expect(rateText(perHundred(3, 5), "%")).toBe("60%");
  expect(rateText(perHundred(1, 3), "%")).toBe("33.3%");
  expect(rateText(perHundred(0, 4), "%")).toBe("0%");
  expect(rateText(perHundred(2, 0))).toBe("No data");
});

test("waits are readable", () => {
  const minute = 60_000;
  expect(waitText(null)).toBe("No data");
  expect(waitText(0)).toBe("1 minute");
  expect(waitText(25 * minute)).toBe("25 minutes");
  expect(waitText(60 * minute)).toBe("1 hour");
  expect(waitText(210 * minute)).toBe("3.5 hours");
  expect(waitText(72 * 60 * minute)).toBe("3 days");
});

test("the suggested privacy text mentions the counting", () => {
  expect(JSON.stringify(privacyDraft.blocks)).toContain("daily totals only");
});
