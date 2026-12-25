import type { Metadata } from "next";
import { Suspense } from "react";
import { Comparison, ComparisonSkeleton } from "@/components/saved/comparison";
import { Breadcrumbs } from "@/components/site/breadcrumbs";
import { unlisted } from "@/lib/seo";
import { sitePages } from "@/lib/site";

export const metadata: Metadata = { title: "Compare gemstones", robots: unlisted };

export default function ComparePage() {
  return (
    <div className="shell py-8 lg:py-12">
      <Breadcrumbs trail={[sitePages.home]} current={sitePages.compare.label} />
      <h1 className="mt-4 mb-6 text-5xl leading-none font-medium sm:text-6xl">
        Compare gemstones
      </h1>
      <p className="max-w-prose text-lg">
        Your choice stays in this browser and is separate from your wishlist. Prices and
        availability are current. Comparing does not reserve a gemstone.
      </p>
      <div className="mt-8">
        <Suspense fallback={<ComparisonSkeleton />}>
          <Comparison />
        </Suspense>
      </div>
    </div>
  );
}
