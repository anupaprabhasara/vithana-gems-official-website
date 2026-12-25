import type { Metadata } from "next";
import { Suspense } from "react";
import { Banners } from "@/components/content/page-content";
import { HomeOpening, splitHome } from "@/components/home/opening";
import {
  BeforeYouBuy,
  Categories,
  Featured,
  Newest,
  Story,
  Testimonial,
} from "@/components/home/sections";
import { JsonLd } from "@/components/site/json-ld";
import { organisationData } from "@/lib/seo";
import { getBrand, getHome, getStandardPage, toMetadata } from "@/server/content";

export const generateMetadata = async (): Promise<Metadata> =>
  toMetadata("home", await getStandardPage("home"));

export default function HomePage() {
  return (
    // One boundary, so that no section pushes another down as it arrives.
    <Suspense fallback={<div className="surface-navy min-h-dvh" />}>
      <Home />
    </Suspense>
  );
}

async function Home() {
  const [brand, home] = await Promise.all([getBrand(), getHome()]);
  const { page, banners, lead, featured, newest, categories, guides, hasAbout, testimonial } = home;
  return (
    <>
      <JsonLd data={organisationData(brand)} />
      <HomeOpening page={page} lead={lead} />
      <Categories categories={categories} />
      <Featured gems={featured} />
      {banners.length > 0 && (
        <div className="shell py-14 lg:py-20">
          <Banners banners={banners} />
        </div>
      )}
      <Newest gems={newest} />
      <Story blocks={splitHome(page).story} hasAbout={hasAbout} />
      <Testimonial testimonial={testimonial} />
      <BeforeYouBuy guides={guides} />
    </>
  );
}
