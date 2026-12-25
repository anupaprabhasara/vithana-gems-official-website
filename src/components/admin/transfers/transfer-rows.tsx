import Link from "next/link";
import type { RowAction, RowState, TransferRowView, TransferView } from "@/lib/transfer";
import { actionLinkStyles } from "../../ui/button";

const waiting: Record<RowAction, string> = {
  add: "New draft",
  edit: "Change",
  archive: "Move to the archive",
};
const finished: Record<RowAction, string> = {
  add: "Added as a draft",
  edit: "Changed",
  archive: "Moved to the archive",
};

function describe({ state, action }: TransferRowView): string {
  const labels: Record<RowState, string> = {
    error: "Problem",
    conflict: "Changed elsewhere, left as it is",
    ready: waiting[action],
    unchanged: "No change",
    applied: finished[action],
    refused: "Not saved",
  };
  return labels[state];
}

/** What each line does, or did, to its stone. */
export function TransferRows({
  rows,
  kind,
}: {
  rows: TransferRowView[];
  kind: TransferView["kind"];
}) {
  return (
    <ul aria-label="Lines" className="border-t border-line">
      {rows.map((row) => (
        <li
          key={row.id}
          className="grid gap-x-8 gap-y-2 border-b border-line py-4 md:grid-cols-[16rem_1fr]"
        >
          <div>
            <p className="text-slate">{kind === "import" ? `Line ${row.line}` : "Undo"}</p>
            <p className="font-semibold wrap-anywhere">
              {row.gem ? (
                <Link href={`/admin/gems/${row.gem}`} className={actionLinkStyles}>
                  {row.reference}
                </Link>
              ) : (
                row.reference || "No ID"
              )}
            </p>
            <p>{describe(row)}</p>
            {row.published && <p className="text-slate">Published</p>}
          </div>
          <div className="min-w-0">
            {row.problems.map((problem) => (
              <p key={problem} className="font-semibold text-danger wrap-anywhere">
                {problem}
              </p>
            ))}
            {row.warnings.map((warning) => (
              <p key={warning} className="wrap-anywhere">
                {warning}
              </p>
            ))}
            {row.changes.length > 0 && (
              <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-[11rem_1fr]">
                {row.changes.map(({ label, from, to }) => (
                  <div key={label} className="contents">
                    <dt className="text-slate">{label}</dt>
                    <dd className="wrap-anywhere whitespace-pre-line">
                      {from && (
                        <>
                          <span className="sr-only">From </span>
                          <del className="text-slate">{from}</del>
                          <span className="sr-only"> to </span>{" "}
                        </>
                      )}
                      {to || "(empty)"}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
