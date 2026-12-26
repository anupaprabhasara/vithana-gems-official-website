import Link from "next/link";
import type { ReactNode } from "react";
import type { PublicBanner, PublicBlock, PublicPage } from "@/server/public-content";
import { GalleryFrame } from "../gem/gallery-frame";
import { actionLinkStyles, buttonStyles } from "../ui/button";

/** An address was checked when it was saved. See `isSafeHref`. */
export function ContentLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  return href.startsWith("/") ? (
    <Link href={href} className={className}>
      {children}
    </Link>
  ) : (
    <a href={href} rel="noopener noreferrer" className={className}>
      {children}
    </a>
  );
}

const lines = (text: string) => text.split("\n").filter((line) => line.trim());

/** Paragraphs are separated by a blank line. Single line breaks are kept. */
export function Prose({ text }: { text: string }) {
  return text.split(/\n\s*\n/).map((paragraph, index) => (
    <p key={index} className="whitespace-pre-line wrap-anywhere">
      {paragraph}
    </p>
  ));
}

/** The address of a heading within its page. */
export const sectionId = (index: number) => `section-${index + 1}`;

/** The sections of a page. Everything in them is plain text. */
export function Blocks({ blocks }: { blocks: PublicBlock[] }) {
  if (blocks.length === 0) return null;
  return (
    <div className="flex max-w-prose flex-col items-start gap-5 text-lg">
      {blocks.map((block, index) => {
        switch (block.type) {
          case "heading":
            return (
              <h2
                key={index}
                id={sectionId(index)}
                // Clear of the header, which stays on screen.
                className="mt-5 scroll-mt-28 text-3xl font-semibold wrap-anywhere"
              >
                {block.text}
              </h2>
            );
          case "paragraph":
            return <Prose key={index} text={block.text} />;
          case "list":
            return (
              <ul key={index} className="list-disc space-y-2 pl-6 marker:text-gold">
                {lines(block.text).map((line, item) => (
                  <li key={item} className="wrap-anywhere">
                    {line}
                  </li>
                ))}
              </ul>
            );
          case "photo":
            return (
              <figure key={index} className="w-full">
                <GalleryFrame photo={block.photo} sizes="(min-width: 48rem) 41rem, calc(100vw - 2.5rem)" />
                {block.caption && (
                  <figcaption className="mt-2 text-base text-slate">{block.caption}</figcaption>
                )}
              </figure>
            );
          case "link":
            return (
              <ContentLink
                key={index}
                href={block.href}
                className={actionLinkStyles}
              >
                {block.label}
              </ContentLink>
            );
        }
      })}
    </div>
  );
}

export function TestimonialQuote({
  testimonial: { quote, name, place },
}: {
  testimonial: PublicPage["testimonials"][number];
}) {
  return (
    <figure className="max-w-prose border-l-2 border-gold pl-6">
      <blockquote className="flex flex-col gap-4 font-serif text-2xl">
        <Prose text={quote} />
      </blockquote>
      {(name || place) && (
        <figcaption className="mt-3 text-slate">
          {[name, place].filter(Boolean).join(", ")}
        </figcaption>
      )}
    </figure>
  );
}

export function PageContent({ page }: { page: PublicPage }) {
  return (
    <div className="flex flex-col gap-12">
      <Blocks blocks={page.blocks} />
      {page.questions.length > 0 && (
        <div className="max-w-prose border-t border-line">
          {page.questions.map(({ question, answer }, index) => (
            <details key={index} className="border-b border-line">
              <summary className="min-h-11 cursor-pointer py-3 text-lg font-semibold wrap-anywhere">
                {question}
              </summary>
              <div className="flex flex-col gap-4 pb-5">
                <Prose text={answer} />
              </div>
            </details>
          ))}
        </div>
      )}
      {page.testimonials.length > 0 && (
        <ul aria-label="Testimonials" className="flex max-w-prose flex-col gap-10">
          {page.testimonials.map((testimonial, index) => (
            <li key={index}>
              <TestimonialQuote testimonial={testimonial} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Banners({ banners }: { banners: PublicBanner[] }) {
  if (banners.length === 0) return null;
  return (
    <ul aria-label="Highlights" className="flex flex-col gap-6">
      {banners.map(({ heading, text, photo, link }, index) => (
        <li
          key={index}
          className={`grid items-center gap-8 border-y border-line py-8 ${photo ? "md:grid-cols-2" : ""}`}
        >
          {photo && <GalleryFrame photo={photo} sizes="(min-width: 48rem) calc(50vw - 2rem), calc(100vw - 2.5rem)" />}
          <div className="flex min-w-0 flex-col items-start gap-4">
            <h2 className="text-4xl font-medium wrap-anywhere">{heading}</h2>
            {text && <Prose text={text} />}
            {link && (
              <ContentLink href={link.href} className={buttonStyles.secondary}>
                {link.label}
              </ContentLink>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
