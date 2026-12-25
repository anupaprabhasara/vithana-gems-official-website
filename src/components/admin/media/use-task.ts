"use client";

import { useState, useTransition } from "react";
import type { Result } from "@/app/admin/(signed-in)/media/actions";

/** Runs one server action at a time and keeps its refusal for display. */
export function useTask() {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const run = (work: () => Promise<Result<unknown>>, done?: () => void) =>
    start(async () => {
      setError("");
      const result = await work().catch(() => null);
      if (result?.ok) return done?.();
      setError(
        result?.message ??
          "The server could not be reached, or you were signed out. Reload the page and try again.",
      );
    });
  return { pending, error, run };
}
