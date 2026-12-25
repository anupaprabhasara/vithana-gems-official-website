import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GalleryFrame } from "@/components/gem/gallery-frame";
import { GemFacts } from "@/components/gem/gem-facts";
import { StatusLabel } from "@/components/gem/status-label";
import { textLinkStyles } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
import { formatMoney } from "@/lib/money";
import { requireAdminPage } from "@/server/admin/access";
import { getGemEditor, previewGem } from "@/server/admin/gem-views";

export const metadata: Metadata = { title: "Preview" };
export const instant = false;

export default async function PreviewPage({ params }: PageProps<"/admin/gems/[id]/preview">) {
  await requireAdminPage();
  const { id } = await params;
  const [gem, editor] = await Promise.all([previewGem(id), getGemEditor(id)]);
  if (!gem || !editor) notFound();
  const photos = gem.gallery;
  return (
    <>
      <Link href={`/admin/gems/${id}`} className={textLinkStyles}>
        Back to editing
      </Link>
      <div className="mt-4">
        <Notice
          title={
            editor.saved.publication === "published"
              ? "This is what visitors receive now"
              : "Only you can see this preview"
          }
        >
          It shows the saved information. Photographs that are not approved, and claims without
          recorded evidence, are left out for visitors and therefore here.
        </Notice>
      </div>
      <article className="mt-8 grid gap-10 lg:grid-cols-2">
        <div>
          <GalleryFrame photo={gem.cover} sizes="(min-width: 64rem) 36rem, 100vw" />
          {photos.length > 1 && (
            <ul aria-label="All photographs" className="mt-4 grid grid-cols-4 gap-3">
              {photos.map((photo) => (
                <li key={photo.url}>
                  <GalleryFrame photo={photo} sizes="10rem" />
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="min-w-0">
          <p className="flex flex-wrap justify-between gap-x-6 text-slate">
            {gem.reference}
            <StatusLabel stock={gem.stock} />
          </p>
          <h1 className="mt-2 text-4xl font-medium wrap-anywhere sm:text-5xl">{gem.name}</h1>
          <p className="mt-4 flex flex-wrap gap-x-8 text-xl font-semibold tabular-nums">
            {gem.prices ? (
              <>
                <span>{formatMoney(gem.prices.USD, "USD")}</span>
                <span>{formatMoney(gem.prices.LKR, "LKR")}</span>
              </>
            ) : (
              <span className="font-normal text-slate">Price not shown</span>
            )}
          </p>
          {gem.description && (
            <p className="mt-6 max-w-prose whitespace-pre-line wrap-anywhere">{gem.description}</p>
          )}
          <div className="mt-8">
            <GemFacts gem={gem} />
          </div>
        </div>
      </article>
    </>
  );
}
