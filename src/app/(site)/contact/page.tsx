import type { Metadata } from "next";
import Link from "next/link";
import { ContactForm } from "@/components/enquiry/contact-form";
import { Breadcrumbs } from "@/components/site/breadcrumbs";
import { textLinkStyles } from "@/components/ui/button";
import { sitePages } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contact",
  description: "Send a message to Vithana Gems.",
};

export default function ContactPage() {
  return (
    <div className="shell py-8 lg:py-12">
      <Breadcrumbs trail={[sitePages.home]} current={sitePages.contact.label} />
      <h1 className="mt-4 text-5xl leading-none font-medium sm:text-6xl">
        {sitePages.contact.label}
      </h1>
      <p className="mt-6 max-w-prose">
        Send us a general question here. To ask about the price of a stone, open its page in{" "}
        <Link href={sitePages.gems.href} className={textLinkStyles}>
          the catalogue
        </Link>{" "}
        and request a quotation.
      </p>
      <div className="mt-8">
        <ContactForm />
      </div>
    </div>
  );
}
