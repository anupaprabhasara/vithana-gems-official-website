"use client";

import { useReportWebVitals } from "next/web-vitals";
import { useEffect } from "react";
import { ratings, vitals, type Measurement } from "@/lib/measure";

/** Survives leaving the page. A lost count is not worth another try. */
function send(measurement: Measurement) {
  navigator.sendBeacon?.("/api/counts", JSON.stringify(measurement));
}

/** Counts one opening of a stone's page or of a category. Shows nothing. */
export function CountView({ gem, category }: { gem?: string; category?: string }) {
  useEffect(() => {
    if (gem) send({ gem });
    else if (category) send({ category });
  }, [gem, category]);
  return null;
}

type Metric = Parameters<Parameters<typeof useReportWebVitals>[0]>[0];

/** A value can be reported again each time the page is left. The first one counts. */
const reported = new Set<string>();

// Defined once, because a new function would report everything again.
function report({ id, name, rating, navigationType }: Metric) {
  const vital = vitals.find((value) => value === name);
  // Only some browsers measure links inside the site, so they are left out.
  if (!vital || !ratings.includes(rating) || navigationType === "soft-navigation") return;
  if (reported.has(id)) return;
  reported.add(id);
  send({ vital, rating });
}

/** Reports how quickly pages open for real visitors. Shows nothing. */
export function PageSpeed() {
  useReportWebVitals(report);
  return null;
}
