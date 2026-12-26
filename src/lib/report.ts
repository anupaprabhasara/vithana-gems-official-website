import { z } from "zod";
import "./zod-in-browser";

/** A year, with a leap day. */
export const MAX_DAYS = 366;
export const presets = [7, 30, 90, 365] as const;

/** Whole days in Sri Lanka, both included. */
export type Period = { from: string; to: string };

export const addDays = (day: string, days: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** The last so many days, today included. */
export const lastDays = (days: number, today: string): Period => ({
  from: addDays(today, 1 - days),
  to: today,
});

/**
 * Reads the days from an address. Dates that make no sense give the last 30 days,
 * and `shortened` says that a longer period was cut to its latest year.
 */
export function readPeriod(
  query: Record<string, string | string[] | undefined>,
  today: string,
): Period & { shortened: boolean } {
  // Nothing here is older, and the year 0000 has no year before it.
  const day = (key: string) =>
    z.iso.date().refine((date) => date >= "2000").safeParse(query[key]).data;
  const usual = lastDays(30, today);
  const until = day("to") ?? today;
  const since = day("from") ?? addDays(until < today ? until : today, -29);
  if (since > today && until > today) return { ...usual, shortened: false };
  const [first, last] = since <= until ? [since, until] : [until, since];
  const to = last < today ? last : today;
  const earliest = addDays(to, 1 - MAX_DAYS);
  return { from: first < earliest ? earliest : first, to, shortened: first < earliest };
}

/** How many for every hundred. Null when there is nothing to divide by. */
export const perHundred = (part: number, whole: number): number | null =>
  whole === 0 ? null : (part / whole) * 100;

const oneDecimal = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 });
export const NO_DATA = "No data";
export const rateText = (rate: number | null, unit = "") =>
  rate === null ? NO_DATA : `${oneDecimal.format(rate)}${unit}`;

/** "25 minutes", "3.5 hours" or "2 days". */
export function waitText(milliseconds: number | null): string {
  if (milliseconds === null) return NO_DATA;
  const minutes = milliseconds / 60_000;
  const [amount, unit] =
    minutes < 60
      ? [Math.max(1, Math.round(minutes)), "minute"]
      : minutes < 48 * 60
        ? [minutes / 60, "hour"]
        : [minutes / 1440, "day"];
  const text = oneDecimal.format(amount);
  return `${text} ${unit}${text === "1" ? "" : "s"}`;
}
