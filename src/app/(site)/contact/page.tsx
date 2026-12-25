import type { Metadata } from "next";
import { Suspense } from "react";
import { PageContent } from "@/components/content/page-content";
import { ContactForm } from "@/components/enquiry/contact-form";
import { Breadcrumbs } from "@/components/site/breadcrumbs";
import { sitePages } from "@/lib/site";
import { getStandardPage, toMetadata } from "@/server/content";

export const generateMetadata = async (): Promise<Metadata> =>
  toMetadata("contact", await getStandardPage("contact"));

export default function ContactPage() {
  return (
    <div className="shell py-8 lg:py-12">
      <Breadcrumbs trail={[sitePages.home]} current={sitePages.contact.label} />
      <Suspense fallback={<div className="min-h-60" />}>
        <Introduction />
      </Suspense>
      <div className="mt-8">
        <ContactForm />
      </div>
    </div>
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
