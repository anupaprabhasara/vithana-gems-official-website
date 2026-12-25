"use client";

import Link from "next/link";
import { useLayoutEffect, useState } from "react";
import type { SavedList } from "@/lib/saved";
import { sitePages } from "@/lib/site";
import { buttonStyles, textLinkStyles } from "../ui/button";
import { Notice } from "../ui/feedback";
import { Icon } from "../ui/icon";
import { addSaved, clearSaved, removeSaved, useOnlyInMemory } from "./saved-gems";

export type Removed = { reference: string; name: string; place: number };

/** Taking stones out of a list, with one step back. */
export function useRemoval(list: SavedList, references: readonly string[] | null) {
  const [removed, setRemoved] = useState<Removed | null>(null);
  /** The stone just put back. Its button takes the focus from "Undo". */
  const [restored, setRestored] = useState<string | null>(null);

  // Next.js keeps this page hidden for a later visit, when this is no longer news.
  useLayoutEffect(() => () => setRemoved(null), []);

  return {
    // Another tab may have put it back.
    removed: removed && !references?.includes(removed.reference) ? removed : null,
    restored,
    remove(reference: string, name: string) {
      setRemoved({ reference, name, place: references?.indexOf(reference) ?? 0 });
      setRestored(null);
      removeSaved(list, reference);
    },
    undo() {
      if (!removed) return;
      addSaved(list, removed.reference, removed.place);
      setRestored(removed.reference);
      setRemoved(null);
    },
    clear() {
      setRemoved(null);
      setRestored(null);
      clearSaved(list);
      // The button that was pressed is gone.
      document.getElementById("main")?.focus();
    },
  };
}

export function RemoveButton({
  name,
  onRemove,
  focused,
}: {
  name: string;
  onRemove: () => void;
  focused: boolean;
}) {
  return (
    <button
      type="button"
      autoFocus={focused}
      onClick={onRemove}
      className="relative inline-flex min-h-11 cursor-pointer items-center gap-2 font-normal underline-offset-4 hover:underline"
    >
      <Icon name="close" />
      Remove<span className="sr-only"> {name}</span>
    </button>
  );
}

/** Takes the focus, because the button that was pressed is gone. */
export function RemovedNotice({ removed, onUndo }: { removed: Removed; onUndo: () => void }) {
  return (
    <div role="status" className="flex flex-col items-start border border-line p-4">
      <p className="wrap-anywhere">{removed.name} was removed.</p>
      <button
        type="button"
        autoFocus
        onClick={onUndo}
        className={`${textLinkStyles} relative min-h-11 cursor-pointer`}
      >
        Undo<span className="sr-only"> removing {removed.name}</span>
      </button>
    </div>
  );
}

/** Says no more than that: a draft, an archived stone and an unknown ID look alike. */
export const NOT_LISTED = "This gemstone is not listed at the moment.";

/** For browsers that refuse to store anything, as some private windows do. */
export function OnlyInMemoryNotice() {
  if (!useOnlyInMemory()) return null;
  return (
    <Notice title="This browser does not keep your lists">
      They last until you reload or close this page.
    </Notice>
  );
}

export const CatalogueLink = () => (
  <Link href={sitePages.gems.href} className={buttonStyles.primary}>
    Explore gemstones
  </Link>
);
