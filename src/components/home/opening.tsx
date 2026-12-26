import Link from "next/link";
import { gemHref } from "@/lib/catalogue";
import { formatCarats, type PublicGem } from "@/lib/gem";
import { sitePages } from "@/lib/site";
import type { PublicBlock, PublicPage } from "@/server/public-content";
import { Prose } from "../content/page-content";
import { GalleryFrame } from "../gem/gallery-frame";
import { Price } from "../gem/price";
import { buttonStyles } from "../ui/button";
import { StoneDrawing } from "./stone-drawing";

/**
 * The first photograph and the opening text of the owner's page stand at the
 * top. Whatever follows is the story, further down.
 */
export function splitHome({ blocks }: Pick<PublicPage, "blocks">) {
  const photo = blocks.find((block) => block.type === "photo") ?? null;
  const others = blocks.filter((block) => block !== photo);
  const text = others[0]?.type === "paragraph" ? others[0].text : "";
  const story: PublicBlock[] = text ? others.slice(1) : others;
  return { photo, text, story };
}

/**
 * Words and photograph stand side by side and never overlap, so the words stay
 * legible beside a light or a dark photograph.
 */
export function HomeOpening({
  page,
  lead,
  headingLevel: Heading = "h1",
}: {
  page: PublicPage;
  /** A stone to show when the page has no photograph of its own. */
  lead: PublicGem | null;
  headingLevel?: "h1" | "h2";
}) {
  const { photo, text } = splitHome(page);
  const shown = photo?.photo ?? lead?.cover ?? null;
  return (
    <div className="surface-navy">
      {/* The words line up with the rest of the page, the photograph meets the edge. */}
      <div className="mx-auto grid max-w-[90rem] md:grid-cols-2">
        <div className="flex min-w-0 flex-col justify-center gap-6 py-12 pr-[max(1.25rem,env(safe-area-inset-right))] pl-[max(1.25rem,env(safe-area-inset-left))] text-lg sm:py-16 md:py-10 md:pr-[max(2.5rem,env(safe-area-inset-right))] md:pl-[max(2.5rem,env(safe-area-inset-left))] lg:py-16 min-[80rem]:pl-[calc((min(100vw,90rem)-80rem)/2+2.5rem)]">
          <span aria-hidden="true" className="h-px w-16 bg-gold" />
          <Heading className="max-w-3xl text-[2.75rem] leading-none font-medium wrap-anywhere min-[23rem]:text-5xl lg:text-6xl xl:text-7xl">
            {page.title}
          </Heading>
          {text && (
            <div className="flex max-w-prose flex-col gap-4 text-white/85">
              <Prose text={text} />
            </div>
          )}
          <Link href={sitePages.gems.href} className={`${buttonStyles.onNavy} self-start`}>
            Explore gemstones
          </Link>
          {photo?.caption && <p className="text-base text-white/80">{photo.caption}</p>}
          {!photo && lead?.cover && (
            <p className="text-base text-white/80 wrap-anywhere">
              Shown here:{" "}
              <Link
                href={gemHref(lead.slug)}
                className="inline-flex min-h-11 items-center text-white underline decoration-gold decoration-2 underline-offset-4 hover:decoration-white"
              >
                {lead.name}
              </Link>
              <br />
              {lead.reference}
              {lead.caratMilli !== null && `, ${formatCarats(lead.caratMilli)}`},{" "}
              <Price prices={lead.prices} />
            </p>
          )}
        </div>
        {shown ? (
          // A long text makes this side taller than the square photograph.
          <div className="flex items-center bg-mist">
            <GalleryFrame
              photo={shown}
              sizes="(min-width: 90rem) 45rem, (min-width: 48rem) 50vw, 100vw"
              eager
            />
          </div>
        ) : (
          // Small screens keep their room for the words.
          <div className="hidden items-center justify-center p-10 md:flex">
            <StoneDrawing className="h-auto w-full max-w-lg" />
          </div>
        )}
      </div>
    </div>
  );
}
