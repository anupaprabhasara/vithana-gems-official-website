import type { Metadata } from "next";
import { Suspense } from "react";
import { PageContent } from "@/components/content/page-content";
import { ContactForm } from "@/components/enquiry/contact-form";
import { Breadcrumbs } from "@/components/site/breadcrumbs";
import { sitePages } from "@/lib/site";
import { ContactDetails, hasContactDetails } from "@/components/site/contact-details";
import { getBrand, getStandardPage, toMetadata } from "@/server/content";

export const generateMetadata = async (): Promise<Metadata> =>
  toMetadata("contact", await getStandardPage("contact"));

export default function ContactPage() {
  return (
    <div className="shell py-8 lg:py-12">
      <Breadcrumbs trail={[sitePages.home]} current={sitePages.contact.label} />
      <Suspense fallback={<div className="min-h-60" />}>
        <Introduction />
      </Suspense>
      <div className="mt-8 grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <ContactForm />
        <Suspense>
          <Details />
        </Suspense>
      </div>
    </div>
  );
}

async function Details() {
  const brand = await getBrand();
  if (!hasContactDetails(brand)) return null;
  return (
    <section
      aria-labelledby="other-ways"
      className="flex flex-col gap-4 border-t border-line pt-8 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8"
    >
      <h2 id="other-ways" className="text-2xl font-semibold">
        Other ways to reach us
      </h2>
      <ContactDetails brand={brand} on="white" />
    </section>
  );
}

async function Introduction() {
  const page = await getStandardPage("contact");
  return (
    <>
      <h1 className="mt-4 mb-6 text-5xl leading-none font-medium sm:text-6xl">{page.title}</h1>
      <PageContent page={page} />
    </>
  );
}
