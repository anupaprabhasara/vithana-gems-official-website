/**
 * Exact decimals held as whole numbers of a smaller unit, so that sorting and
 * comparison never depend on floating-point rounding.
 */

/** Reads a plain positive decimal such as "850.00". Returns null if invalid. */
export function parseDecimal(text: string, places: number): number | null {
  const match = /^(\d{1,20})(?:\.(\d{1,20}))?$/.exec(text);
  if (!match) return null;
  const [, whole, fraction = ""] = match;
  if (fraction.length > places) return null;
  const units = BigInt(whole + fraction.padEnd(places, "0"));
  if (units <= BigInt(0) || units > BigInt(Number.MAX_SAFE_INTEGER)) return null;
  return Number(units);
}

/** The inverse of parseDecimal, always showing every decimal place. */
export function formatDecimal(units: number, places: number): string {
  if (!Number.isSafeInteger(units) || units < 0) {
    throw new RangeError("Expected a non-negative safe integer");
  }
  const digits = String(units).padStart(places + 1, "0");
  return `${digits.slice(0, -places)}.${digits.slice(-places)}`;
}
