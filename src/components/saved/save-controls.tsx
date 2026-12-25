"use client";

import Link from "next/link";
import { useState } from "react";
import type { PublicGem } from "@/lib/gem";
import { savedLimits, savedLists, type SavedList } from "@/lib/saved";
import { sitePages } from "@/lib/site";
import { textLinkStyles } from "../ui/button";
import { Icon } from "../ui/icon";
import { addSaved, removeSaved, useSaved } from "./saved-gems";

const names: Record<SavedList, string> = { wishlist: "wishlist", compare: "comparison" };

/** Two separate choices for one stone: keeping it, and comparing it. */
export function SaveControls({
  gem,
  lists = savedLists,
}: {
  gem: Pick<PublicGem, "reference" | "name">;
  lists?: readonly SavedList[];
}) {
  const saved = { wishlist: useSaved("wishlist"), compare: useSaved("compare") };
  /** The list that this stone was last added to, or was meant to be. */
  const [tried, setTried] = useState<SavedList | null>(null);
  const references = tried && saved[tried];
  const added = references?.includes(gem.reference);

  function toggle(list: SavedList) {
    const remove = saved[list]?.includes(gem.reference);
    if (remove) removeSaved(list, gem.reference);
    else addSaved(list, gem.reference);
    setTried(remove ? null : list);
  }

  return (
    <>
      <div className="flex flex-wrap gap-x-5">
        {lists.map((list) => {
          const chosen = saved[list]?.includes(gem.reference);
          return (
            <button
              key={list}
              type="button"
              aria-pressed={chosen}
              onClick={() => toggle(list)}
              className="inline-flex min-h-11 cursor-pointer relative items-center gap-2 border-b-2 border-transparent hover:border-line aria-pressed:border-gold"
            >
              <Icon name={list} filled={chosen} />
              {sitePages[list].label}
              <span className="sr-only"> {gem.name}</span>
            </button>
          );
        })}
      </div>
      {tried === "compare" && added && (
        <p role="status" className="mt-1">
          <Link
            href={sitePages.compare.href}
            className={`${textLinkStyles} inline-flex min-h-11 items-center`}
          >
            View comparison ({references!.length} of {savedLimits.compare})
          </Link>
        </p>
      )}
      {tried && references && !added && references.length >= savedLimits[tried] && (
        <p role="alert" className="mt-1">
          Your {names[tried]} is full. It holds up to {savedLimits[tried]} gemstones.{" "}
          <Link
            href={sitePages[tried].href}
            className={`${textLinkStyles} inline-flex min-h-11 items-center`}
          >
            Remove one first
          </Link>
        </p>
      )}
    </>
  );
}
