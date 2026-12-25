import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Banners, PageContent } from "@/components/content/page-content";
import { GemCard, gemGridStyles } from "@/components/gem/gem-card";
import { MessagePage } from "@/components/message-page";
import { buttonStyles } from "@/components/ui/button";
import { sitePages } from "@/lib/site";
import { getBanners, getFeatured, getStandardPage, toMetadata } from "@/server/content";

export const generateMetadata = async (): Promise<Metadata> =>
  toMetadata("home", await getStandardPage("home"));

export default function Home() {
  return (
    <>
      <Suspense fallback={<div className="min-h-dvh" />}>
        <Introduction />
      </Suspense>
      <Suspense>
        <Highlights />
      </Suspense>
      <Suspense>
        <Featured />
      </Suspense>
    </>
  );
}

async function Introduction() {
  const page = await getStandardPage("home");
  return (
    <MessagePage title={page.title}>
      <PageContent page={page} />
      <Link href={sitePages.gems.href} className={buttonStyles.primary}>
        Browse gemstones
      </Link>
    </MessagePage>
  );
}

async function Highlights() {
  const banners = await getBanners();
  if (banners.length === 0) return null;
  return (
    <div className="shell pb-16">
      <Banners banners={banners} />
    </div>
  );
}

async function Featured() {
  const gems = await getFeatured();
  if (gems.length === 0) return null;
  return (
    <section aria-labelledby="featured" className="shell pb-20">
      <h2 id="featured" className="mb-6 text-4xl font-medium">
        Featured gemstones
      </h2>
      <div className={gemGridStyles}>
        {gems.map((gem) => (
          <GemCard key={gem.reference} gem={gem} headingLevel="h3" />
        ))}
      </div>
    </section>
  );
}
