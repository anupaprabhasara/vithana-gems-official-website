"use client";

import { useSyncExternalStore, type ReactNode } from "react";

const never = () => () => {};

/**
 * Keeps the fields inside closed until the page can record what is typed. On a
 * slow connection the page is visible earlier, and a price typed then would stay
 * on the screen but be missing from what is saved.
 */
export function WhenReady({ children }: { children: ReactNode }) {
  const ready = useSyncExternalStore(never, () => true, () => false);
  return (
    <fieldset disabled={!ready} className="contents">
      {children}
    </fieldset>
  );
}
