import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Banners, PageContent } from "@/components/content/page-content";
import { CurrencyProvider } from "@/components/currency";
import { GemCard, gemGridStyles } from "@/components/gem/gem-card";
import { HomeOpening, splitHome } from "@/components/home/opening";
import { Story } from "@/components/home/sections";
import { BrandDetails, FooterLinks } from "@/components/site/site-footer";
import { actionLinkStyles } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
import { contentTitles, parseContentKey } from "@/lib/content";
import { searchTexts } from "@/lib/seo";
import { requireAdminPage } from "@/server/admin/access";
import { previewContent, type ContentPreview } from "@/server/admin/content";
import { savedCurrency } from "@/server/currency";

export const metadata: Metadata = { title: "Content preview" };
export const instant = false;

export default async function ContentPreviewPage({
  params,
  searchParams,
}: PageProps<"/admin/content/[key]/preview">) {
  await requireAdminPage();
  const key = parseContentKey((await params).key);
  const asked = (await searchParams).version;
  const version = asked === undefined ? null : Number(asked);
  if (!key || (version !== null && !Number.isSafeInteger(version))) notFound();
  const preview = await previewContent(key, version);
  if (!preview) notFound();
  return (
    <>
      <h1 className="sr-only">Preview of {contentTitles[key]}</h1>
      <Link href={`/admin/content/${key}`} className={actionLinkStyles}>
        Back to editing
      </Link>
      <div className="mt-4">
        <Notice title="Only you can see this preview">
          {contentTitles[key]}, {version === null ? "the saved draft" : `version ${version}`}.
          Hidden entries, photographs that are not approved and links to pages that are not
          published are left out for visitors and therefore here.
        </Notice>
      </div>
      {preview.kind === "page" && preview.suggested && (
        <div className="mt-4">
          <Notice title="Sample text">
            This is the suggested draft. Nobody has approved it yet.
          </Notice>
        </div>
      )}
      <section aria-label="Preview" className="mt-8">
        <Shown preview={preview} isHome={key === "home"} />
      </section>
    </>
  );
}

function Shown({ preview, isHome }: { preview: ContentPreview; isHome: boolean }) {
  switch (preview.kind) {
    case "page": {
      const { page } = preview;
      const search = searchTexts(page, isHome);
      return (
        <>
          {isHome ? (
            <>
              <HomeOpening page={page} lead={null} headingLevel="h2" />
              <Story blocks={splitHome(page).story} />
            </>
          ) : (
            <>
              <h2 className="mb-6 text-5xl leading-none font-medium wrap-anywhere">
                {page.title}
              </h2>
              <PageContent page={page} />
            </>
          )}
          <dl className="mt-12 border-t border-line pt-4 text-slate">
            <dt className="font-semibold">Search title</dt>
            <dd>{search.title}</dd>
            <dt className="mt-3 font-semibold">Search description</dt>
            <dd>{search.description}</dd>
            <dt className="mt-3 font-semibold">Sharing image</dt>
            <dd>{page.shareImage ? page.shareImage.alt : "None"}</dd>
          </dl>
        </>
      );
    }
    case "banners":
      return preview.banners.length ? <Banners banners={preview.banners} /> : <Nothing />;
    case "featured":
      return preview.gems.length ? (
        <CurrencyProvider saved={savedCurrency()}>
          <Suspense>
            <div className={gemGridStyles}>
              {preview.gems.map((gem) => (
                <GemCard key={gem.reference} gem={gem} headingLevel="h3" controls={null} />
              ))}
            </div>
          </Suspense>
        </CurrencyProvider>
      ) : (
        <Nothing />
      );
    case "navigation":
      return (
        <div className="surface-navy flex flex-col gap-8 p-6">
          <ul aria-label="Header links" className="flex flex-wrap gap-x-10 gap-y-3">
            {preview.links.header.map(({ href, label }) => (
              <li key={href}>{label}</li>
            ))}
          </ul>
          <FooterLinks groups={preview.links.footer} />
        </div>
      );
    case "brand":
      return (
        <div className="surface-navy p-6 pt-14">
          <BrandDetails brand={preview.brand} />
          {preview.brand.smallPrint && <p className="mt-6">{preview.brand.smallPrint}</p>}
        </div>
      );
  }
}

const Nothing = () => <p className="text-slate">Visitors would see nothing here.</p>;
