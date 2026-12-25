import type { Metadata } from "next";
import { io } from "next/cache";
import { notFound, permanentRedirect } from "next/navigation";
import { cache, Suspense } from "react";
import { QuotationRequest } from "@/components/enquiry/quotation-form";
import { GemCard, gemGridStyles } from "@/components/gem/gem-card";
import { GemDetail, GemDetailSkeleton } from "@/components/gem/gem-detail";
import { Price } from "@/components/gem/price";
import { Breadcrumbs } from "@/components/site/breadcrumbs";
import { Notice } from "@/components/ui/feedback";
import { gemHref } from "@/lib/catalogue";
import type { PublicGem } from "@/lib/gem";
import { sitePages } from "@/lib/site";
import { findAvailableGems, findPublicGem } from "@/server/gems";
import { getServerSettings } from "@/server/settings";

type Props = PageProps<"/gems/[slug]">;

/** One lookup for the page and its metadata. */
const lookUp = cache(async (slug: string) => {
  await io();
  return findPublicGem(slug);
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const found = await lookUp(slug);
  if (found?.kind !== "gem") return {};
  const { name, reference } = found.gem;
  return {
    title: `${name} (${reference})`,
    alternates: { canonical: gemHref(slug) },
  };
}

export default function GemPage({ params }: Props) {
  return (
    <div className="shell py-8 lg:py-12">
      <Suspense fallback={<GemDetailSkeleton />}>
        <Listing params={params} />
      </Suspense>
    </div>
  );
}

async function Listing({ params }: Pick<Props, "params">) {
  const found = await lookUp((await params).slug);
  // The proxy has answered page loads already; this is for links in the site.
  if (!found) notFound();
  if (found.kind === "redirect") permanentRedirect(gemHref(found.slug));
  const { gem } = found;
  const { reference, name, cover, prices, quotable } = gem;
  const { phoneOrWhatsApp } = await getServerSettings();
  return (
    <>
      <Breadcrumbs trail={[sitePages.home, sitePages.gems]} current={gem.name} />
      <div className="mt-4">
        <GemDetail
          gem={gem}
          price={<Price prices={gem.prices} />}
          reportHref={`/api/gems/${gem.slug}/report`}
        >
          {gem.stock === "reserved" && (
            <Notice title="This gemstone is on hold">
              It is reserved and cannot be quoted at the moment. The price is shown for
              information.
            </Notice>
          )}
          {gem.stock === "sold" && (
            <Notice title="This gemstone has been sold">
              {gem.prices
                ? "The price shown is the last listed price."
                : "It stays here for reference."}
            </Notice>
          )}
          {/* Always here, so that a form in use survives a change of stock. */}
          <QuotationRequest
            key={reference}
            gem={{ reference, name, cover, prices, quotable }}
            phoneRule={phoneOrWhatsApp}
          />
        </GemDetail>
      </div>
      {!gem.quotable && <OtherGems beside={gem} />}
    </>
  );
}

async function OtherGems({ beside }: { beside: PublicGem }) {
  const gems = await findAvailableGems(beside, 3);
  if (gems.length === 0) return null;
  return (
    <section aria-labelledby="other-gems" className="mt-16 border-t border-line pt-10">
      <h2 id="other-gems" className="mb-6 text-3xl font-semibold">
        Available gemstones
      </h2>
      <div className={gemGridStyles}>
        {gems.map((gem) => (
          <GemCard key={gem.reference} gem={gem} headingLevel="h3" />
        ))}
      </div>
    </section>
  );
}
