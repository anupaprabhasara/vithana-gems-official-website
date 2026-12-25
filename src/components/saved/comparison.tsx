"use client";

import Link from "next/link";
import { useId, type CSSProperties, type ReactNode } from "react";
import { gemHref, quotationHref } from "@/lib/catalogue";
import type { PublicGem } from "@/lib/gem";
import { savedLimits } from "@/lib/saved";
import { sitePages } from "@/lib/site";
import { GalleryFrame } from "../gem/gallery-frame";
import { FactValue, gemFacts } from "../gem/gem-facts";
import { Price } from "../gem/price";
import { StatusLabel } from "../gem/status-label";
import { buttonStyles, textLinkStyles } from "../ui/button";
import { EmptyState, Notice, RetryMessage } from "../ui/feedback";
import {
  CatalogueLink,
  NOT_LISTED,
  OnlyInMemoryNotice,
  RemoveButton,
  RemovedNotice,
  useRemoval,
} from "./list-parts";
import { useCurrentGems, useSaved } from "./saved-gems";

export function Comparison() {
  const references = useSaved("compare");
  const { gems, failed, retry } = useCurrentGems(references);
  const { removed, restored, remove, undo, clear } = useRemoval("compare", references);

  if (!references) return <ComparisonSkeleton />;
  const count = references.length;
  const undoNotice = removed && (
    <RemovedNotice key={removed.reference} removed={removed} onUndo={undo} />
  );
  if (count === 0) {
    return (
      <div className="flex flex-col gap-6">
        {undoNotice}
        <EmptyState title="Nothing to compare yet" action={<CatalogueLink />}>
          <p>
            Choose “Compare” on two to {savedLimits.compare} gemstones to see them side by side.
          </p>
        </EmptyState>
      </div>
    );
  }

  const shown = references.flatMap((reference) => gems.get(reference) ?? []);
  const withdrawn = references.filter((reference) => gems.get(reference) === null);
  const loading = !failed && references.some((reference) => !gems.has(reference));
  const removal = (reference: string, name: string) => (
    <RemoveButton
      name={name}
      focused={restored === reference}
      onRemove={() => remove(reference, name)}
    />
  );
  return (
    <div className="flex flex-col gap-6">
      <OnlyInMemoryNotice />
      {failed && (
        <RetryMessage message="We could not load the current details." onRetry={retry} />
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
        <p role="status" className="text-slate">
          {count} of {savedLimits.compare} gemstones chosen
        </p>
        <button type="button" onClick={clear} className={buttonStyles.secondary}>
          Clear comparison
        </button>
      </div>
      {undoNotice}
      {withdrawn.map((reference) => (
        <div
          key={reference}
          className="flex flex-wrap items-center justify-between gap-x-6 border border-line px-4 py-2"
        >
          <p>
            <span className="text-slate">{reference}</span> {NOT_LISTED}
          </p>
          {removal(reference, reference)}
        </div>
      ))}
      {count === 1 && (
        <Notice title="Choose at least one more gemstone">
          <p>A comparison needs two to {savedLimits.compare}.</p>
          <Link
            href={sitePages.gems.href}
            className={`${textLinkStyles} inline-flex min-h-11 items-center`}
          >
            Explore gemstones
          </Link>
        </Notice>
      )}
      {loading && shown.length === 0 ? (
        <ComparisonSkeleton />
      ) : (
        shown.length > 0 && (
          <Table gems={shown} remove={(gem) => removal(gem.reference, gem.name)} />
        )
      )}
    </div>
  );
}

// Cells carry the lines, because merged borders do not move with a sticky column.
const cell = "border-b border-line px-3 py-3 align-top wrap-anywhere";
const labelCell = `${cell} sticky left-0 z-1 bg-white pl-0 text-left font-normal text-slate`;

/** Scrolls sideways inside itself. The names of the rows stay in view. */
function Table({
  gems,
  remove,
}: {
  gems: PublicGem[];
  remove: (gem: PublicGem) => ReactNode;
}) {
  const heading = useId();
  const row = (label: string, value: (gem: PublicGem) => ReactNode) => (
    <tr key={label}>
      <th scope="row" className={labelCell}>
        {label}
      </th>
      {gems.map((gem) => (
        <td key={gem.reference} className={cell}>
          {value(gem)}
        </td>
      ))}
    </tr>
  );
  const facts = gems.map((gem) => gemFacts(gem).flatMap((group) => group.facts));
  return (
    <section
      aria-labelledby={heading}
      // Lets the keyboard scroll it. Positioned, so hidden words inside scroll along.
      tabIndex={0}
      className="relative isolate overflow-x-auto border-t border-line"
    >
      <h2 id={heading} className="sr-only">
        Comparison
      </h2>
      <div
        style={{ "--gems": gems.length } as CSSProperties}
        className="max-w-[calc(12rem+var(--gems)*22rem)] min-w-[calc(6.75rem+var(--gems)*9rem)]"
      >
        <table className="w-full table-fixed border-separate border-spacing-0">
          <colgroup>
            <col className="w-27 sm:w-32 lg:w-48" />
            {gems.map((gem) => (
              <col key={gem.reference} />
            ))}
          </colgroup>
          <thead>
            <tr>
              <th scope="col" className={labelCell}>
                Gemstone
              </th>
              {gems.map((gem) => (
                <th key={gem.reference} scope="col" className={`${cell} text-left font-normal`}>
                  <span className="block text-slate">{gem.reference}</span>{" "}
                  <span className="block font-serif text-xl leading-tight font-semibold sm:text-2xl">
                    {gem.name}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {row("Photograph", (gem) => (
              <GalleryFrame photo={gem.cover} sizes="(min-width: 64rem) 22rem, 45vw" eager />
            ))}
            {row("Price", (gem) => (
              <>
                <Price prices={gem.prices} />
                {gem.stock === "sold" && gem.prices && (
                  <span className="block text-slate">Last listed price</span>
                )}
              </>
            ))}
            {row("Availability", (gem) => (
              <StatusLabel stock={gem.stock} />
            ))}
            {row("Actions", (gem) => (
              <div className="flex flex-col items-start">
                <Link href={gemHref(gem.slug)} className={actionStyles}>
                  View gemstone<span className="sr-only"> {gem.name}</span>
                </Link>
                {gem.quotable && (
                  <Link href={quotationHref(gem.slug)} className={actionStyles}>
                    Request a quotation<span className="sr-only"> {gem.name}</span>
                  </Link>
                )}
                {remove(gem)}
              </div>
            ))}
            {facts[0].map(([label], index) =>
              row(label, (gem) => <FactValue value={facts[gems.indexOf(gem)][index][1]} />),
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const actionStyles = `${textLinkStyles} inline-flex min-h-11 items-center`;

export function ComparisonSkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Loading comparison</span>
      <div aria-hidden="true" className="h-96 bg-line motion-safe:animate-pulse" />
    </div>
  );
}
