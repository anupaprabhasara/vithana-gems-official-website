import type { ReactNode } from "react";
import type { PublicGem } from "@/lib/gem";
import { textLinkStyles } from "../ui/button";
import { GemFacts } from "./gem-facts";
import { GemGallery } from "./gem-gallery";
import { StatusLabel } from "./status-label";

/** One stone in full, for visitors and for the administrator's preview. */
export function GemDetail({
  gem,
  price,
  reportHref,
  children,
}: {
  gem: PublicGem;
  price: ReactNode;
  /** Leave out where visitors cannot open the report. */
  reportHref?: string;
  /** What can be done with the stone now. Follows the price. */
  children?: ReactNode;
}) {
  return (
    <article className="grid gap-10 lg:grid-cols-2 lg:gap-14">
      <GemGallery cover={gem.cover} photos={gem.gallery} />
      <div className="min-w-0">
        <p className="flex flex-wrap justify-between gap-x-6 text-slate">
          {gem.reference}
          <StatusLabel stock={gem.stock} />
        </p>
        <h1 className="mt-2 text-4xl font-medium wrap-anywhere sm:text-5xl">
          {gem.name}
        </h1>
        <p className="mt-4 flex flex-wrap gap-x-8 text-2xl">{price}</p>
        {children && <div className="mt-6">{children}</div>}
        {gem.description && (
          <p className="mt-6 max-w-prose whitespace-pre-line wrap-anywhere">
            {gem.description}
          </p>
        )}
        <div className="mt-8">
          <GemFacts gem={gem} />
        </div>
        {reportHref && gem.report && (
          <a
            href={reportHref}
            target="_blank"
            rel="noopener"
            className={`${textLinkStyles} mt-4 inline-flex min-h-11 items-center`}
          >
            View the laboratory report (opens a new tab)
          </a>
        )}
      </div>
    </article>
  );
}

export function GemDetailSkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Loading gemstone</span>
      <div
        aria-hidden="true"
        className="grid gap-10 motion-safe:animate-pulse lg:grid-cols-2 lg:gap-14"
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
