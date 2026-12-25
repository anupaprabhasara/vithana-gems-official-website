import type { ReactNode } from "react";
import { formatCarats, type PublicGem } from "@/lib/gem";
import { actionLinkStyles } from "../ui/button";
import { GemFacts } from "./gem-facts";
import { GemGallery } from "./gem-gallery";
import { StatusLabel } from "./status-label";

/**
 * One stone in full, for visitors and for the administrator's preview. On small
 * screens the action stands last and, until reached, waits at the bottom of the
 * screen. See `action-bar` in globals.css.
 */
export function GemDetail({
  gem,
  price,
  reportHref,
  notice,
  controls,
  action,
}: {
  gem: PublicGem;
  price: ReactNode;
  /** Leave out where visitors cannot open the report. */
  reportHref?: string;
  /** Why the stone cannot be quoted. Follows the price. */
  notice?: ReactNode;
  /** Saving and comparing. */
  controls?: ReactNode;
  /** What can be done with the stone now. */
  action?: ReactNode;
}) {
  return (
    <article className={`${layout} lg:grid-rows-[auto_1fr]`}>
      <div className="min-w-0 lg:row-span-2">
        <GemGallery name={gem.name} cover={gem.cover} photos={gem.gallery} />
      </div>
      <div className="min-w-0">
        <p className="flex flex-wrap justify-between gap-x-6 text-slate">
          {gem.reference}
          <StatusLabel stock={gem.stock} />
        </p>
        <h1 className="mt-2 text-4xl font-medium wrap-anywhere sm:text-5xl">
          {gem.name}
        </h1>
        <p className="mt-3 text-lg text-slate">
          {gem.caratMilli === null ? "Weight not specified" : formatCarats(gem.caratMilli)}
        </p>
        <p className="mt-3 flex flex-wrap gap-x-8 text-2xl">{price}</p>
        {reportHref && gem.report && (
          <a
            href={reportHref}
            target="_blank"
            rel="noopener"
            className={`${actionLinkStyles} mt-2`}
          >
            View the laboratory report (opens a new tab)
          </a>
        )}
        {controls && <div className="mt-3">{controls}</div>}
        {notice && <div className="mt-4">{notice}</div>}
      </div>
      {action && (
        <div className="action-bar order-last min-w-0 empty:hidden lg:order-none">{action}</div>
      )}
      <div className="flex min-w-0 flex-col gap-10 lg:col-span-2 lg:mt-8">
        {gem.description && (
          <p className="max-w-prose text-lg whitespace-pre-line wrap-anywhere">
            {gem.description}
          </p>
        )}
        <GemFacts gem={gem} />
      </div>
    </article>
  );
}

/** The bar can stay on screen only in a column, not inside a grid row. */
const layout = "flex flex-col gap-y-6 lg:grid lg:grid-cols-2 lg:gap-x-14";

export function GemDetailSkeleton() {
  return (
    // As high as the screen, so that the footer does not come into view and leave again.
    <div role="status" className="min-h-dvh">
      <span className="sr-only">Loading gemstone</span>
      {/* The place of the trail above the stone. */}
      <div aria-hidden="true" className="mb-4 flex h-11 items-center motion-safe:animate-pulse">
        <div className="h-5 w-64 bg-line" />
      </div>
      <div
        aria-hidden="true"
        className={`${layout} motion-safe:animate-pulse`}
      >
        <div className="aspect-square bg-line" />
        <div>
          <div className="h-6 w-full bg-line" />
          <div className="mt-2 h-12 w-4/5 bg-line" />
          <div className="mt-4 h-8 w-1/2 bg-line" />
          <div className="mt-8 h-64 w-full bg-line" />
        </div>
      </div>
    </div>
  );
}
