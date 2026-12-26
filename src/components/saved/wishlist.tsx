"use client";

import Link from "next/link";
import { useLayoutEffect, useState } from "react";
import { sitePages } from "@/lib/site";
import { GemCard, GemCardSkeleton, gemGridStyles, GemGridSkeleton } from "../gem/gem-card";
import { actionLinkStyles, buttonStyles } from "../ui/button";
import { EmptyState, RetryMessage } from "../ui/feedback";
import {
  CatalogueLink,
  NOT_LISTED,
  OnlyInMemoryNotice,
  RemoveButton,
  RemovedNotice,
  useRemoval,
} from "./list-parts";
import { SaveControls } from "./save-controls";
import { useCurrentGems, useSaved } from "./saved-gems";

export function Wishlist() {
  const references = useSaved("wishlist");
  const compared = useSaved("compare")?.length ?? 0;
  const { gems, failed, retry } = useCurrentGems(references);
  const { removed, restored, remove, undo, clear } = useRemoval("wishlist", references);

  if (!references) return <GemGridSkeleton count={3} />;
  const count = references.length;
  if (count === 0 && !removed) {
    return (
      <EmptyState title="Your wishlist is empty" action={<CatalogueLink />}>
        <p>Choose “Wishlist” on any gemstone to keep it here.</p>
      </EmptyState>
    );
  }

  const cells = references.map((reference, index) => {
    const gem = gems.get(reference);
    const button = (name: string) => (
      <RemoveButton
        name={name}
        focused={restored === reference}
        onRemove={() => remove(reference, name)}
      />
    );
    return (
      <li key={reference} className="min-w-0">
        {gem ? (
          <GemCard
            gem={gem}
            eager={index === 0}
            controls={
              <>
                <SaveControls gem={gem} lists={["compare"]} />
                {button(gem.name)}
              </>
            }
          />
        ) : gem === null ? (
          <div className="flex flex-col items-start gap-2 border border-line p-4">
            <p className="text-slate">{reference}</p>
            <p>{NOT_LISTED}</p>
            {button(reference)}
          </div>
        ) : failed ? (
          <div className="flex flex-col items-start gap-2 border border-line p-4">
            <p>{reference}</p>
            {button(reference)}
          </div>
        ) : (
          <GemCardSkeleton />
        )}
      </li>
    );
  });
  if (removed) {
    // In the place of the stone, so nothing else on the page moves.
    cells.splice(
      removed.place,
      0,
      <li key={`removed-${removed.reference}`} className="min-w-0">
        <RemovedNotice removed={removed} onUndo={undo} />
      </li>,
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <OnlyInMemoryNotice />
      {failed && (
        <RetryMessage message="We could not load the current details." onRetry={retry} />
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-b border-line pb-3">
        <p role="status" className="text-slate">
          {count} {count === 1 ? "gemstone" : "gemstones"} saved
        </p>
        {compared > 0 && (
          <Link
            href={sitePages.compare.href}
            className={actionLinkStyles}
          >
            View comparison ({compared})
          </Link>
        )}
        {count > 0 && <ClearButton count={count} onClear={clear} />}
      </div>
      <ul className={gemGridStyles}>{cells}</ul>
    </div>
  );
}

function ClearButton({ count, onClear }: { count: number; onClear: () => void }) {
  const [asking, setAsking] = useState(false);
  /** Gives the focus back after "Keep", but does not take it when the page opens. */
  const [kept, setKept] = useState(false);
  useLayoutEffect(() => () => setAsking(false), []);

  if (!asking) {
    return (
      <button
        type="button"
        autoFocus={kept}
        onClick={() => setAsking(true)}
        className={buttonStyles.secondary}
      >
        Clear wishlist
      </button>
    );
  }
  const keep = () => {
    setKept(true);
    setAsking(false);
  };
  return (
    <div
      role="group"
      aria-labelledby="clear-wishlist"
      onKeyDown={(event) => event.key === "Escape" && keep()}
      className="flex flex-wrap items-center gap-3"
    >
      <p id="clear-wishlist">
        Remove {count === 1 ? "the gemstone" : `all ${count} gemstones`}? This cannot be undone.
      </p>
      <button
        type="button"
        autoFocus
        aria-describedby="clear-wishlist"
        onClick={keep}
        className={buttonStyles.secondary}
      >
        Keep
      </button>
      <button
        type="button"
        aria-describedby="clear-wishlist"
        onClick={onClear}
        className={buttonStyles.primary}
      >
        Remove all
      </button>
    </div>
  );
}
