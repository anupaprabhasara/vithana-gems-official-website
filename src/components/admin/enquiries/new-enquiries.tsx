"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * The number of new requests beside the link. The layout around it is not drawn
 * again on every navigation, so it also asks when the page or the tab changes.
 */
export function NewEnquiries({ counted }: { counted: { count: number } }) {
  const pathname = usePathname();
  const [latest, setLatest] = useState({ counted, count: counted.count });
  useEffect(() => {
    const stop = new AbortController();
    const ask = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const response = await fetch("/api/admin/enquiries/new", { signal: stop.signal });
        if (!response.ok) return;
        const { count } = (await response.json()) as { count: number };
        setLatest({ counted, count });
      } catch {
        // The last known number stays.
      }
    };
    void ask();
    document.addEventListener("visibilitychange", ask);
    return () => {
      stop.abort();
      document.removeEventListener("visibilitychange", ask);
    };
  }, [pathname, counted]);

  // A newer answer from the server replaces what was asked before it.
  const count = latest.counted === counted ? latest.count : counted.count;
  return count > 0 ? (
    <span className="bg-gold px-2 font-semibold text-navy tabular-nums">{count} new</span>
  ) : null;
}
