import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AssetList } from "@/components/admin/media/asset-list";
import { GalleryEditor, ReportEditor } from "@/components/admin/media/gallery-editor";
import { textLinkStyles } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
import { requireAdminPage } from "@/server/admin/access";
import { getGemMedia } from "@/server/admin/media";
import { mediaAvailable } from "@/server/media/storage";

export const metadata: Metadata = { title: "Listing photographs" };
export const instant = false;
export const maxDuration = 60;

export default async function GemPhotosPage({
  params,
}: PageProps<"/admin/gems/[id]/photos">) {
  await requireAdminPage();
  const media = await getGemMedia((await params).id);
  if (!media) notFound();
  return (
    <>
      <Link href="/admin/media" className={textLinkStyles}>
        Back to media
      </Link>
      <h1 className="mt-4 text-4xl font-medium wrap-anywhere sm:text-5xl">{media.name}</h1>
      <p className="mt-2 text-slate">
        {media.reference}, {media.publication}
      </p>
      {media.publication === "archived" ? (
        <div className="mt-8">
          <Notice title="This listing is archived">Its photographs cannot be changed.</Notice>
        </div>
      ) : !mediaAvailable() ? (
        <div className="mt-8">
          <Notice tone="error" title="File storage is not set up">
            The steps are in docs/vithana/MEDIA.md.
          </Notice>
        </div>
      ) : (
        <>
          <section aria-labelledby="photos" className="mt-8">
            <h2 id="photos" className="mb-4 text-2xl font-semibold">
              Photographs
            </h2>
            <GalleryEditor media={media} />
          </section>
          {media.waiting.length > 0 && (
            <section aria-labelledby="waiting" className="mt-12">
              <h2 id="waiting" className="text-2xl font-semibold">
                Not in the listing yet
              </h2>
              <AssetList assets={media.waiting} />
            </section>
          )}
          <section aria-labelledby="report" className="mt-12">
            <h2 id="report" className="mb-4 text-2xl font-semibold">
              Laboratory report
            </h2>
            <ReportEditor media={media} />
          </section>
        </>
      )}
    </>
  );
}
