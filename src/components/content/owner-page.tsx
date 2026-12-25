import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { policyPages, relatedPages, sitePages, type OwnerPage } from "@/lib/site";
import { dayText } from "@/lib/time";
import { getOwnerPage, openPages, toMetadata } from "@/server/content";
import type { PublicPage } from "@/server/public-content";
import { GalleryFrame } from "../gem/gallery-frame";
import { splitHome } from "../home/opening";
import { Breadcrumbs } from "../site/breadcrumbs";
import { textLinkStyles } from "../ui/button";
import { Blocks, PageContent, Prose, sectionId } from "./page-content";

const titleStyles = "text-5xl leading-none font-medium wrap-anywhere sm:text-6xl";
const linkStyles = `${textLinkStyles} inline-flex min-h-11 items-center`;

/** Says nothing about a page that is not published. */
export async function ownerPageMetadata(page: OwnerPage): Promise<Metadata> {
  const found = await getOwnerPage(page);
  return found ? toMetadata(page, found.page) : { title: "Page not found" };
}

/** A page whose texts are the owner's. It exists only while it is published. */
export function OwnerPageView({ page }: { page: OwnerPage }) {
  return (
    <div className="shell py-8 lg:py-12">
      <Breadcrumbs trail={[sitePages.home]} current={sitePages[page].label} />
      <Suspense fallback={<div className="min-h-dvh" />}>
        <Published page={page} />
      </Suspense>
    </div>
  );
}

async function Published({ page }: { page: OwnerPage }) {
  const [found, open] = await Promise.all([getOwnerPage(page), openPages()]);
  // The proxy has answered page loads already; this is for links in the site.
  if (!found) notFound();
  const related = relatedPages[page].filter((other) => open.includes(other));
  return (
    <>
      <article className="mt-4">
        {page === "about" ? (
          <Story page={found.page} />
        ) : (
          <>
            <h1 className={titleStyles}>{found.page.title}</h1>
            {policyPages.includes(page) && found.publishedOn && (
              <p className="mt-4 text-slate">
                Last updated{" "}
                <time dateTime={found.publishedOn}>{dayText(found.publishedOn)}</time>
              </p>
            )}
            <div className="mt-8">
              <WithContents page={found.page} />
            </div>
          </>
        )}
      </article>
      {related.length > 0 && (
        <nav aria-labelledby="related" className="mt-16 border-t border-line pt-8">
          <h2 id="related" className="text-2xl font-semibold">
            Continue with
          </h2>
          <ul className="mt-2 flex flex-wrap gap-x-10">
            {related.map((other) => (
              <li key={other}>
                <Link href={sitePages[other].href} className={linkStyles}>
                  {sitePages[other].label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </>
  );
}

/** The first photograph and the opening text stand side by side on wide screens. */
function Story({ page }: { page: PublicPage }) {
  const { photo, text, story } = splitHome(page);
  return (
    <>
      <div className={photo ? "grid items-center gap-x-16 gap-y-8 md:grid-cols-2" : ""}>
        <div className="flex min-w-0 flex-col gap-6">
          <h1 className={titleStyles}>{page.title}</h1>
          {text && (
            <div className="flex max-w-prose flex-col gap-5 text-lg">
              <Prose text={text} />
            </div>
          )}
        </div>
        {photo && (
          <figure className="min-w-0">
            <GalleryFrame photo={photo.photo} sizes="(min-width: 48rem) 50vw, 100vw" eager />
            {photo.caption && (
              <figcaption className="mt-2 text-slate">{photo.caption}</figcaption>
            )}
          </figure>
        )}
      </div>
      {story.length > 0 && (
        <div className="mt-12 lg:mt-16">
          <Blocks blocks={story} />
        </div>
      )}
    </>
  );
}

/** A long page starts with a list of its headings. */
const ENOUGH_HEADINGS = 3;

function WithContents({ page }: { page: PublicPage }) {
  const headings = page.blocks.flatMap((block, index) =>
    block.type === "heading" ? [{ text: block.text, id: sectionId(index) }] : [],
  );
  if (headings.length < ENOUGH_HEADINGS) return <PageContent page={page} />;
  return (
    <div className="grid gap-x-16 gap-y-10 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <nav aria-label="On this page">
        <ul className="border-t border-line lg:sticky lg:top-24">
          {headings.map(({ text, id }) => (
            <li key={id} className="border-b border-line">
              <a
                href={`#${id}`}
                className="flex min-h-11 items-center py-2 decoration-gold decoration-2 underline-offset-4 wrap-anywhere hover:underline"
              >
                {text}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <PageContent page={page} />
    </div>
  );
}
