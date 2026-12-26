"use client";

import { useState, useTransition } from "react";
import type { Problem } from "@/server/operations";

type Outcome = { ok: true } | { ok: false; message: string; problems?: Problem[] };

export const LOST_CONNECTION =
  "The server could not be reached, or you were signed out. Reload the page and try again.";

/** Runs one server action at a time and keeps its refusal for display. */
export function useTask() {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [problems, setProblems] = useState<Problem[]>([]);
  const run = (work: () => Promise<Outcome>, done?: () => void) =>
    start(async () => {
      setError("");
      setProblems([]);
      const result = await work().catch(() => null);
      if (result?.ok) return done?.();
      setError(result?.message ?? LOST_CONNECTION);
      setProblems(result?.problems ?? []);
    });
  /** What is wrong with one field, for display beside it. */
  const problem = (name: string) => problems.find(({ field }) => field === name)?.message;
  return { pending, error, problem, run };
}
