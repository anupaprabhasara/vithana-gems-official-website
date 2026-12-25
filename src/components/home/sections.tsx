import Link from "next/link";
import type { ReactNode } from "react";
import { categoryHref, gemHref } from "@/lib/catalogue";
import { formatCarats, type PublicGem } from "@/lib/gem";
import { sitePages } from "@/lib/site";
import type { HomeContent } from "@/server/content";
import type { PublicBlock } from "@/server/public-content";
import { Blocks, TestimonialQuote } from "../content/page-content";
import { GalleryFrame } from "../gem/gallery-frame";
import { GemCard, gemGridStyles } from "../gem/gem-card";
import { Price } from "../gem/price";
import { SaveControls } from "../saved/save-controls";
import { textLinkStyles } from "../ui/button";

// Every section leaves itself out when it has nothing to show.

const headingStyles = "text-4xl leading-tight font-medium sm:text-5xl";
const linkStyles = `${textLinkStyles} inline-flex min-h-11 items-center`;

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="shell py-14 lg:py-20">
      <h2 id={id} className={`mb-8 ${headingStyles}`}>
        {title}
      </h2>
      {children}
    </section>
  );
}

/** A printed index rather than tiles, so one category looks as intended as ten. */
export function Categories({ categories }: Pick<HomeContent, "categories">) {
  if (categories.length === 0) return null;
  return (
    <section
      aria-labelledby="categories"
      className="shell grid gap-x-16 gap-y-6 py-14 md:grid-cols-[2fr_3fr] lg:py-20"
    >
      <div>
        <h2 id="categories" className={headingStyles}>
          Explore by category
        </h2>
        <Link href={sitePages.gems.href} className={`${linkStyles} mt-3`}>
          See all gemstones
        </Link>
      </div>
      <ul className="border-t border-line">
        {categories.map(({ slug, name, gems }) => (
          <li key={slug} className="border-b border-line">
            <Link
              href={categoryHref(slug)}
              className="group flex min-h-16 items-center justify-between gap-6 py-3"
            >
              <span className="min-w-0 font-serif text-2xl font-semibold decoration-gold decoration-2 underline-offset-4 wrap-anywhere group-hover:underline sm:text-3xl">
                {name}
              </span>{" "}
              <span className="flex-none text-slate">
                {gems} {gems === 1 ? "gemstone" : "gemstones"}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Featured({ gems }: { gems: PublicGem[] }) {
  if (gems.length === 0) return null;
  return (
    <Section id="featured" title="Featured gemstones">
      <div className={gemGridStyles}>
        {gems.map((gem) => (
          <GemCard key={gem.reference} gem={gem} headingLevel="h3" />
        ))}
      </div>
    </Section>
  );
}

export function Newest({ gems }: { gems: PublicGem[] }) {
  if (gems.length === 0) return null;
  return (
    <div className="bg-mist">
      <Section id="newest" title="Newest arrivals">
        <ul className="grid gap-x-16 border-t border-line lg:grid-cols-2">
          {gems.map((gem) => (
            <li
              key={gem.reference}
              className="group relative flex items-center gap-5 border-b border-line py-5 sm:gap-8"
            >
              <div className="w-28 flex-none bg-white sm:w-36">
                <GalleryFrame photo={gem.cover} sizes="9rem" />
              </div>
              <div className="min-w-0">
                <p className="text-slate">{gem.reference}</p>
                <h3 className="text-2xl leading-tight font-semibold wrap-anywhere">
                  <Link
                    href={gemHref(gem.slug)}
                    className="decoration-gold decoration-2 underline-offset-4 group-hover:underline after:absolute after:inset-0"
                  >
                    {gem.name}
                  </Link>
                </h3>
                <p className="mt-1 text-slate">
                  {gem.caratMilli === null
                    ? "Weight not specified"
                    : formatCarats(gem.caratMilli)}
                </p>
                <p className="mt-1">
                  <Price prices={gem.prices} />
                </p>
                <div className="relative">
                  <SaveControls gem={gem} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}

/** What the owner wrote on the home page below the opening. */
export function Story({ blocks, hasAbout }: { blocks: PublicBlock[]; hasAbout?: boolean }) {
  if (blocks.length === 0) return null;
  return (
    <section aria-label="Our story" className="shell py-14 lg:py-20">
      <div className="md:ml-[calc(40%+1.2rem)]">
        <Blocks blocks={blocks} />
        {hasAbout && (
          <Link href={sitePages.about.href} className={`${linkStyles} mt-6`}>
            Read our story
          </Link>
        )}
      </div>
    </section>
  );
}

export function Testimonial({ testimonial }: Pick<HomeContent, "testimonial">) {
  if (!testimonial) return null;
  return (
    <section aria-label="From a buyer" className="shell py-14 lg:py-20">
      <TestimonialQuote testimonial={testimonial} />
      <Link href={sitePages.testimonials.href} className={`${linkStyles} mt-6`}>
        {sitePages.testimonials.label}
      </Link>
    </section>
  );
}

/** Always here: whoever reaches the end has somewhere to go. */
export function BeforeYouBuy({ guides }: Pick<HomeContent, "guides">) {
  return (
    <div className="border-t border-line">
      <Section id="before-you-buy" title="Before you buy">
        <ul className="grid gap-x-16 gap-y-10 md:grid-cols-2 lg:grid-cols-3">
          {guides.map(({ href, title, text }) => (
            <Step key={href} title={title} text={text} href={href} label={`Read: ${title}`} />
          ))}
          <Step
            title="Ask for a quotation"
            text="Open any available gemstone to request a quotation. You need no account, and a request does not reserve the stone."
            href={sitePages.gems.href}
            label="Choose a gemstone"
          />
          <Step
            title="Ask a question"
            text="Send us a message about anything else."
            href={sitePages.contact.href}
            label="Contact us"
          />
        </ul>
      </Section>
    </div>
  );
}

function Step({
  title,
  text,
  href,
  label,
}: {
  title: string;
  text: string;
  href: string;
  label: string;
}) {
  return (
    <li className="flex min-w-0 flex-col items-start gap-2 border-l-2 border-gold pl-6">
      <h3 className="text-2xl font-semibold wrap-anywhere">{title}</h3>
      {text && <p className="max-w-prose wrap-anywhere">{text}</p>}
      <Link href={href} className={linkStyles}>
        {label}
      </Link>
    </li>
  );
}
