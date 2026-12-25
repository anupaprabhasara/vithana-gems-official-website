import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GemEditor } from "@/components/admin/gems/gem-editor";
import { ReportEditor } from "@/components/admin/media/gallery-editor";
import { GemPhotographs, StorageMissing } from "@/components/admin/media/gem-media";
import { StatusLabel } from "@/components/gem/status-label";
import { textLinkStyles } from "@/components/ui/button";
import { publicationLabels } from "@/lib/gem";
import { requireAdminPage } from "@/server/admin/access";
import { listCategories } from "@/server/admin/categories";
import { getGemEditor } from "@/server/admin/gem-views";
import { getGemMedia, listEvidenceFiles } from "@/server/admin/media";
import { mediaAvailable } from "@/server/media/storage";

export const metadata: Metadata = { title: "Edit gem" };
export const instant = false;
/** Seconds. Checking a large photograph takes a while. */
export const maxDuration = 60;

export default async function EditGemPage({ params }: PageProps<"/admin/gems/[id]">) {
  await requireAdminPage();
  const { id } = await params;
  const [data, media] = await Promise.all([getGemEditor(id), getGemMedia(id)]);
  if (!data || !media) notFound();
  const [categories, files] = await Promise.all([listCategories(), listEvidenceFiles(id)]);
  const { saved, problems, history } = data;
  const editable = saved.publication !== "archived";
  return (
    <>
      <Link href="/admin/gems" className={textLinkStyles}>
        Back to gems
      </Link>
      <h1 className="mt-4 text-4xl font-medium wrap-anywhere sm:text-5xl">{saved.values.name}</h1>
      <p className="mt-2 flex flex-wrap gap-x-6">
        <span className="text-slate">{saved.reference}</span>
        <span>{publicationLabels[saved.publication]}</span>
        <StatusLabel stock={saved.stock} />
      </p>
      <GemEditor
        loaded={saved}
        problems={problems}
        categories={categories}
        files={files}
        photographs={
          !editable ? null : mediaAvailable() ? <GemPhotographs media={media} /> : <StorageMissing />
        }
        report={editable && mediaAvailable() ? <ReportEditor media={media} /> : null}
      />
      <section aria-labelledby="history" className="mt-12">
        <h2 id="history" className="text-2xl font-semibold">
          History
        </h2>
        <p className="text-slate">
          The latest price, availability and listing changes, in Sri Lankan time. Visitors never
          see this.
        </p>
        {history.length === 0 ? (
          <p className="mt-3">No changes recorded.</p>
        ) : (
          <ol aria-label="History" className="mt-3 border-t border-line">
            {history.map((entry) => (
              <li
                key={entry.id}
                className="grid gap-x-6 border-b border-line py-2 sm:grid-cols-[14rem_1fr]"
              >
                <span className="text-slate">{entry.at}</span>
                <span className="wrap-anywhere">{entry.text}</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  );
}
