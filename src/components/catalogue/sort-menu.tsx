"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { buttonStyles } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

/**
 * The orders of the catalogue behind one button, for small screens. A plain
 * disclosure, so it works without a script; the script only closes it again.
 */
export function SortMenu({ current, children }: { current: string; children: ReactNode }) {
  const menu = useRef<HTMLDetailsElement>(null);

  function close() {
    if (!menu.current?.open) return;
    menu.current.open = false;
    // The link that was chosen is hidden now.
    menu.current.querySelector("summary")?.focus({ preventScroll: true });
  }

  useEffect(() => {
    const onPointerDown = ({ target }: PointerEvent) => {
      if (menu.current && !menu.current.contains(target as Node)) menu.current.open = false;
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  return (
    <nav aria-label="Sort by" className="min-w-0">
      <details
        ref={menu}
        onKeyDown={(event) => event.key === "Escape" && close()}
        onClick={(event) => (event.target as Element).closest("a") && close()}
        className="group relative"
      >
        <summary
          className={`${buttonStyles.secondary} list-none px-4! leading-tight [&::-webkit-details-marker]:hidden`}
        >
          <span>
            {/* No room beside the filters on small phones. */}
            <span className="sr-only font-normal min-[26rem]:not-sr-only">Sort:</span> {current}
          </span>
          <span className="group-open:rotate-180">
            <Icon name="down" />
          </span>
        </summary>
        <div className="absolute top-full right-0 z-5 -mt-px min-w-full border border-navy bg-white whitespace-nowrap">
          {children}
        </div>
      </details>
    </nav>
  );
}
