"use client";

import { useState, useTransition } from "react";

type Outcome = { ok: true } | { ok: false; message: string };

export const LOST_CONNECTION =
  "The server could not be reached, or you were signed out. Reload the page and try again.";

/** Runs one server action at a time and keeps its refusal for display. */
export function useTask() {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const run = (work: () => Promise<Outcome>, done?: () => void) =>
    start(async () => {
      setError("");
      const result = await work().catch(() => null);
      if (result?.ok) return done?.();
      setError(result?.message ?? LOST_CONNECTION);
    });
  return { pending, error, run };
}
