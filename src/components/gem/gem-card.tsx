import Link from "next/link";
import type { ReactNode } from "react";
import { gemHref } from "@/lib/catalogue";
import { formatCarats, type PublicGem } from "@/lib/gem";
import { SaveControls } from "../saved/save-controls";
import { GalleryFrame } from "./gallery-frame";
import { Price } from "./price";
import { StatusLabel } from "./status-label";

/** Lay out cards and their skeletons in the same grid, so nothing moves. */
export const gemGridStyles =
  "grid grid-cols-1 gap-x-6 gap-y-10 min-[30rem]:grid-cols-2 lg:grid-cols-3 lg:gap-x-8";

/** For three stones side by side on wide screens. */
const threeAcross = "(min-width: 64rem) 24rem, (min-width: 30rem) calc(50vw - 2rem), calc(100vw - 2.5rem)";

export function GemCard({
  gem,
  headingLevel: Heading = "h2",
  eager,
  sizes = threeAcross,
  controls = <SaveControls gem={gem} />,
}: {
  gem: PublicGem;
  headingLevel?: "h2" | "h3";
  eager?: boolean;
  /** How wide the photograph is drawn, when the grid is another one. */
  sizes?: string;
  /** Buttons below the price. */
  controls?: ReactNode;
}) {
  return (
    <article className="group relative flex min-w-0 flex-col">
      <GalleryFrame photo={gem.cover} sizes={sizes} eager={eager} />
      <div className="mt-4 flex flex-wrap justify-between gap-x-4 text-slate">
        <span>{gem.reference}</span>
        <StatusLabel stock={gem.stock} />
      </div>
      <Heading className="mt-1 text-2xl leading-tight font-semibold wrap-anywhere">
        {/* The link covers the card, giving one large target and one tab stop. */}
        <Link
          href={gemHref(gem.slug)}
          className="decoration-gold decoration-2 underline-offset-4 group-hover:underline after:absolute after:inset-0"
        >
          {gem.name}
        </Link>
      </Heading>
      <p className="mt-1 text-slate">
        {gem.caratMilli === null
          ? "Weight not specified"
          : formatCarats(gem.caratMilli)}
      </p>
      <p className="mt-2 text-lg">
        <Price prices={gem.prices} />
      </p>
      {/* Later in the document than the link, so it lies above it. */}
      {controls && <div className="relative mt-1">{controls}</div>}
    </article>
  );
}

export function GemCardSkeleton() {
  return (
    <div className="flex flex-col motion-safe:animate-pulse">
      <div className="aspect-square bg-line" />
      <div className="mt-4 h-6 w-full bg-line" />
      <div className="mt-1 h-7 w-4/5 bg-line" />
      <div className="mt-2 h-5 w-1/3 bg-line" />
      <div className="mt-3 h-6 w-1/2 bg-line" />
      <div className="mt-3 h-7 w-3/4 bg-line" />
    </div>
  );
}

export function GemGridSkeleton({
  count = 6,
  className = gemGridStyles,
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div role="status">
      <span className="sr-only">Loading gemstones</span>
      <div aria-hidden="true" className={className}>
        {Array.from({ length: count }, (_, index) => (
          <GemCardSkeleton key={index} />
        ))}
      </div>
    </div>
  );
}
