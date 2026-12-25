import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ReportEditor } from "@/components/admin/media/gallery-editor";
import { GemPhotographs, StorageMissing } from "@/components/admin/media/gem-media";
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
      <p className="flex flex-wrap gap-x-6 gap-y-2">
        <Link href="/admin/media" className={textLinkStyles}>
          Back to media
        </Link>
        <Link href={`/admin/gems/${media.id}`} className={textLinkStyles}>
          Edit this gem
        </Link>
      </p>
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
          <StorageMissing />
        </div>
      ) : (
        <>
          <section aria-labelledby="photos" className="mt-8">
            <h2 id="photos" className="mb-4 text-2xl font-semibold">
              Photographs
            </h2>
            <GemPhotographs media={media} />
          </section>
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
