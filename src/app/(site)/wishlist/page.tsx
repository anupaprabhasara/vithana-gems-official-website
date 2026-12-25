import type { Metadata } from "next";
import { Suspense } from "react";
import { GemGridSkeleton } from "@/components/gem/gem-card";
import { Wishlist } from "@/components/saved/wishlist";
import { Breadcrumbs } from "@/components/site/breadcrumbs";
import { unlisted } from "@/lib/seo";
import { sitePages } from "@/lib/site";

export const metadata: Metadata = { title: "Wishlist", robots: unlisted };

export default function WishlistPage() {
  return (
    <div className="shell py-8 lg:py-12">
      <Breadcrumbs trail={[sitePages.home]} current={sitePages.wishlist.label} />
      <h1 className="mt-4 mb-6 text-5xl leading-none font-medium sm:text-6xl">Wishlist</h1>
      <p className="max-w-prose text-lg">
        Your wishlist stays in this browser. You need no account, and it does not appear on your
        other devices. Saving a gemstone does not reserve it.
      </p>
      <div className="mt-8">
        <Suspense fallback={<GemGridSkeleton count={3} />}>
          <Wishlist />
        </Suspense>
      </div>
    </div>
  );
}
