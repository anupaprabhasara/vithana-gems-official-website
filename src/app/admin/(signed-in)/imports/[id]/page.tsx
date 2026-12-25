import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TransferControls, UndoButton } from "@/components/admin/transfers/transfer-controls";
import { TransferRows } from "@/components/admin/transfers/transfer-rows";
import { WhenReady } from "@/components/admin/when-ready";
import { actionLinkStyles } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
import { sriLankanTime } from "@/lib/time";
import { canConfirm, formatLabels, stones, transferFormats } from "@/lib/transfer";
import { requireAdminPage } from "@/server/admin/access";
import { getTransfer } from "@/server/admin/transfers";

export const metadata: Metadata = { title: "Review a spreadsheet" };
export const instant = false;
/** Seconds. Longer than one batch of lines ever takes. */
export const maxDuration = 60;

export default async function TransferPage({
  params,
  searchParams,
}: PageProps<"/admin/imports/[id]">) {
  await requireAdminPage();
  const { id } = await params;
  const page = Math.min(Math.max(Math.trunc(Number((await searchParams).page)) || 1, 1), 100);
  const found = await getTransfer(id, page);
  if (!found) notFound();
  const { transfer, rows, pages } = found;
  const { kind, state, counts, fileName } = transfer;
  const undo = kind === "restore";
  const review = state === "review";

  const summary = [
    review && counts.error && `${counts.error} with problems`,
    review && counts.conflict && `${counts.conflict} changed elsewhere`,
    counts.ready && `${counts.ready} ${review ? "to apply" : "still to do"}`,
    counts.applied && `${counts.applied} saved`,
    !review && counts.conflict && `${counts.conflict} changed elsewhere and left alone`,
    !review && counts.error && `${counts.error} left alone`,
    counts.refused && `${counts.refused} not saved`,
    counts.unchanged && `${counts.unchanged} without a change`,
  ].filter(Boolean);

  return (
    <>
      <p>
        <Link href="/admin/imports" className={actionLinkStyles}>
          Spreadsheets
        </Link>
      </p>
      <h1 className="text-4xl font-medium wrap-anywhere sm:text-5xl">
        {undo ? `Undo ${fileName}` : fileName}
      </h1>
      <p className="mt-3 text-slate">
        {review ? "Checked" : "Started"} {sriLankanTime(new Date(transfer.createdAt))}.
        {transfer.finishedAt && ` Finished ${sriLankanTime(new Date(transfer.finishedAt))}.`}
      </p>
      <p className="mt-1 font-semibold">Lines: {summary.join(", ")}.</p>

      <div className="mt-6 flex max-w-prose flex-col items-start gap-6">
        {review && !canConfirm(transfer) && (
          <Notice
            tone={counts.error + counts.conflict > 0 ? "error" : "info"}
            title={
              counts.error + counts.conflict === 0
                ? "There is nothing to change"
                : undo
                  ? "Nothing can be put back"
                  : "Nothing can be applied yet"
            }
          >
            {counts.error + counts.conflict === 0
              ? "Every line matches the stone as it is now."
              : undo
                ? "The reasons are below."
                : "Correct the lines below in your file and upload it again. No stone was changed."}
          </Notice>
        )}
        {state === "done" && (
          <Notice
            tone={counts.applied ? "success" : "info"}
            title={
              counts.applied
                ? `${undo ? "Undone" : "Finished"}: ${stones(counts.applied)} saved.`
                : "Finished. No stone was changed."
            }
          >
            {counts.refused + counts.conflict > 0 &&
              "Some stones were left as they are. The reasons are below."}
          </Notice>
        )}
        <WhenReady>
          <TransferControls transfer={transfer} />
        </WhenReady>
        {!undo && state === "done" && counts.applied > 0 && <UndoButton id={id} />}
      </div>

      <p className="mt-6 flex flex-wrap gap-x-6">
        {!undo && (
          <a download href={`/api/admin/imports/${id}/file?content=original`} className={actionLinkStyles}>
            Uploaded file
          </a>
        )}
        {transferFormats.map((format) => (
          <a
            key={format}
            download
            href={`/api/admin/imports/${id}/file?content=snapshot&format=${format}`}
            className={actionLinkStyles}
          >
            Stones before the change, {formatLabels[format]}
          </a>
        ))}
        {transfer.source && (
          <Link href={`/admin/imports/${transfer.source}`} className={actionLinkStyles}>
            The import itself
          </Link>
        )}
      </p>

      {rows.length > 0 && (
        <section aria-labelledby="lines" className="mt-8">
          <h2 id="lines" className="mb-3 text-2xl font-semibold">
            {review ? "Review" : "Results"}
          </h2>
          <TransferRows rows={rows} kind={kind} />
        </section>
      )}
      {pages > 1 && (
        <nav aria-label="Pages" className="mt-8 flex items-center gap-6">
          {page > 1 && (
            <Link href={`/admin/imports/${id}?page=${page - 1}`} className={actionLinkStyles}>
              Previous
            </Link>
          )}
          <span>
            Page {page} of {pages}
          </span>
          {page < pages && (
            <Link href={`/admin/imports/${id}?page=${page + 1}`} className={actionLinkStyles}>
              Next
            </Link>
          )}
        </nav>
      )}
    </>
  );
}
