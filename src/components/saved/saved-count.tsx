"use client";

import type { SavedList } from "@/lib/saved";
import { useSaved } from "./saved-gems";

/** How many stones a list holds. Follows the name of the list inside its link. */
export function SavedCount({ list, className }: { list: SavedList; className: string }) {
  const count = useSaved(list)?.length;
  if (!count) return null;
  return (
    <span className={className}>
      {count}
      <span className="sr-only"> {count === 1 ? "gemstone" : "gemstones"}</span>
    </span>
  );
}
