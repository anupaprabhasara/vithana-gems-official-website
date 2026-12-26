import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { cache, Suspense } from "react";
import { QuotationRequest } from "@/components/enquiry/quotation-form";
import { GemCard } from "@/components/gem/gem-card";
import { GemDetail, GemDetailSkeleton } from "@/components/gem/gem-detail";
import { statedFacts } from "@/components/gem/gem-facts";
import { Price } from "@/components/gem/price";
import { CountView } from "@/components/measure";
import { SaveControls } from "@/components/saved/save-controls";
import { Breadcrumbs } from "@/components/site/breadcrumbs";
import { actionLinkStyles } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
import { JsonLd } from "@/components/site/json-ld";
import { gemHref } from "@/lib/catalogue";
import { CURRENCY_KEY, parseCurrency } from "@/lib/currency";
import type { PublicGem } from "@/lib/gem";
import { gemData, gemMetadata } from "@/lib/seo";
import { sitePages } from "@/lib/site";
import { openPages } from "@/server/content";
import { savedCurrency } from "@/server/currency";
import { findPublicGem, findSimilarGems } from "@/server/gems";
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
  return found?.kind === "gem" ? gemMetadata(found.gem) : {};
}

export default function GemPage({ params, searchParams }: Props) {
  return (
    <div className="shell py-8 lg:py-12">
      <Suspense fallback={<GemDetailSkeleton />}>
        <Listing params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Listing({ params, searchParams }: Props) {
  const { slug } = await params;
  // Both reads belong to this visit, not to the part of the page prepared in advance.
  await io();
  const [found, { phoneOrWhatsApp }] = await Promise.all([lookUp(slug), getServerSettings()]);
  // The proxy has answered page loads already; this is for links in the site.
  if (!found) notFound();
  if (found.kind === "redirect") permanentRedirect(gemHref(found.slug));
  const { gem } = found;
  const { reference, name, cover, prices, quotable } = gem;
  return (
    <>
      <CountView gem={reference} />
      <JsonLd data={gemData(gem, statedFacts(gem))} />
      <Breadcrumbs trail={[sitePages.home, sitePages.gems]} current={gem.name} />
      <div className="mt-4">
        <GemDetail
          gem={gem}
          price={<Price prices={gem.prices} />}
          reportHref={`/api/gems/${gem.slug}/report`}
          controls={<SaveControls gem={gem} />}
          notice={!gem.quotable && <StockNotice gem={gem} />}
          action={
            // Always here, so that a form in use survives a change of stock.
            <QuotationRequest
              key={reference}
              gem={{ reference, name, cover, prices, quotable }}
              phoneRule={phoneOrWhatsApp}
            />
          }
        />
      </div>
      <Suspense>
        <Guides />
      </Suspense>
      {/* The stone itself does not wait for these. */}
      <Suspense>
        <SimilarGems beside={gem} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

function StockNotice({ gem }: { gem: PublicGem }) {
  return gem.stock === "reserved" ? (
    <Notice title="This gemstone is on hold">
      It is reserved and cannot be quoted at the moment. The price is shown for information.
    </Notice>
  ) : (
    <Notice title="This gemstone has been sold">
      {gem.prices ? "The price shown is the last listed price." : "It stays here for reference."}
    </Notice>
  );
}

/** What helps to judge a stone, as far as the owner has published it. */
async function Guides() {
  const open = await openPages();
  const pages = (["buyingGuide", "authenticity", "shippingReturns", "faq"] as const).filter(
    (page) => open.includes(page),
  );
  if (pages.length === 0) return null;
  return (
    <nav aria-label="Before you buy" className="mt-10">
      <ul className="flex flex-wrap gap-x-8">
        {pages.map((page) => (
          <li key={page}>
            <Link
              href={sitePages[page].href}
              className={actionLinkStyles}
            >
              {sitePages[page].label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

async function SimilarGems({
  beside,
  searchParams,
}: { beside: PublicGem } & Pick<Props, "searchParams">) {
  const explicit = parseCurrency((await searchParams)[CURRENCY_KEY]);
  const gems = await findSimilarGems(beside, explicit ?? (await savedCurrency()));
  if (gems.length === 0) return null;
  return (
    <section aria-labelledby="similar-gems" className="mt-16 border-t border-line pt-10">
      <h2 id="similar-gems" className="mb-6 text-3xl font-semibold">
        Similar available gemstones
      </h2>
      <div className="grid grid-cols-1 gap-x-6 gap-y-10 min-[30rem]:grid-cols-2 lg:grid-cols-4">
        {gems.map((gem) => (
          <GemCard
            key={gem.reference}
            gem={gem}
            headingLevel="h3"
            sizes="(min-width: 64rem) 18rem, (min-width: 30rem) calc(50vw - 2rem), calc(100vw - 2.5rem)"
          />
        ))}
      </div>
    </section>
  );
}
