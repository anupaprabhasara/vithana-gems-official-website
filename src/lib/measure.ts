// What the storefront may report about a visit. The browser loads this on every
// page, so the checks are in src/server/measure.ts.

export const vitals = ["LCP", "INP", "CLS"] as const;
export type Vital = (typeof vitals)[number];

export const ratings = ["good", "needs-improvement", "poor"] as const;
export type Rating = (typeof ratings)[number];

export const visitDevices = ["mobile", "desktop"] as const;
export type VisitDevice = (typeof visitDevices)[number];

/** One opened page, or one reading of its speed. Never anything about a person. */
export type Measurement =
  | { gem: string }
  | { category: string }
  | { vital: Vital; rating: Rating };
