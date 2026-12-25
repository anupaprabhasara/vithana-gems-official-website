import type { Metadata } from "next";
import Link from "next/link";
import { UploadForm } from "@/components/admin/transfers/upload-form";
import { WhenReady } from "@/components/admin/when-ready";
import { actionLinkStyles, buttonStyles } from "@/components/ui/button";
import { SelectField } from "@/components/ui/form";
import { publicationLabels, publicationStates, stockLabels, stockStates } from "@/lib/gem";
import { sriLankanTime } from "@/lib/time";
import {
  CLEAR,
  columns,
  formatLabels,
  transferFormats,
  type TransferState,
} from "@/lib/transfer";
import { requireAdminPage } from "@/server/admin/access";
import { listCategories } from "@/server/admin/categories";
import { listTransfers } from "@/server/admin/transfers";

export const metadata: Metadata = { title: "Spreadsheets" };
export const instant = false;

const stateLabels: Record<TransferState, string> = {
  review: "Waiting for your review",
  applying: "Interrupted, can be continued",
  done: "Finished",
};

export default async function ImportsPage() {
  await requireAdminPage();
  const [categories, transfers] = await Promise.all([listCategories(), listTransfers()]);
  const formats = transferFormats.map((value) => ({ value, label: formatLabels[value] }));

  return (
    <>
      <h1 className="text-4xl font-medium sm:text-5xl">Spreadsheets</h1>
      <p className="mt-3 max-w-prose text-slate">
        Add or change many stones at once. You see every change before anything is saved, and new
        stones always start as private drafts.
      </p>

      <section aria-labelledby="export" className="mt-10">
        <h2 id="export" className="text-2xl font-semibold">
          Download your stones
        </h2>
        <p className="mt-1 max-w-prose text-slate">
          Change values in this file and upload it below. It holds drafts and claims without
          evidence, so do not send it to customers.
        </p>
        <form
          action="/api/admin/gems/export"
          className="mt-4 grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_auto]"
        >
          <SelectField
            name="listing"
            label="Listing"
            options={[
              { value: "current", label: "All but archived" },
              ...publicationStates.map((value) => ({ value, label: publicationLabels[value] })),
            ]}
          />
          <SelectField
            name="stock"
            label="Availability"
            options={[
              { value: "any", label: "Any" },
              ...stockStates.map((value) => ({ value, label: stockLabels[value] })),
            ]}
          />
          <SelectField
            name="category"
            label="Category"
            options={[
              { value: "", label: "Any" },
              ...categories.map(({ id, name }) => ({ value: id, label: name })),
            ]}
          />
          <SelectField name="format" label="File type" options={formats} />
          <button type="submit" className={buttonStyles.secondary}>
            Download
          </button>
        </form>
        <p className="mt-4 flex flex-wrap gap-x-6">
          {formats.map(({ value, label }) => (
            <a
              key={value}
              download
              href={`/api/admin/imports/template?format=${value}`}
              className={actionLinkStyles}
            >
              Empty template, {label}
            </a>
          ))}
        </p>
      </section>

      <section aria-labelledby="upload" className="mt-10">
        <h2 id="upload" className="mb-4 text-2xl font-semibold">
          Upload changes
        </h2>
        <WhenReady>
          <UploadForm />
        </WhenReady>
        <details className="mt-6">
          <summary className="min-h-11 cursor-pointer py-2 font-semibold">
            Columns and allowed values
          </summary>
          <p className="mt-2 max-w-prose">
            The order of the columns does not matter, and you may leave out any but gem_id. A blank
            cell leaves the value as it is. Type {CLEAR} to empty a value.
          </p>
          <dl className="mt-4 grid gap-x-6 gap-y-2 sm:grid-cols-[14rem_1fr]">
            {columns.map(({ key, hint, ...column }) => (
              <div key={key} className="contents">
                <dt className="font-semibold wrap-anywhere">{key}</dt>
                <dd>
                  {hint}
                  {"clearable" in column && ` ${CLEAR} is allowed.`}
                </dd>
              </div>
            ))}
          </dl>
          <h3 className="mt-6 text-xl font-semibold">Categories</h3>
          <ul className="mt-2">
            {categories.map(({ id, slug, name }) => (
              <li key={id}>
                <span className="font-semibold">{slug}</span>, {name}
              </li>
            ))}
          </ul>
        </details>
      </section>

      <section aria-labelledby="earlier" className="mt-10">
        <h2 id="earlier" className="text-2xl font-semibold">
          Earlier imports
        </h2>
        {transfers.length === 0 ? (
          <p className="mt-1 text-slate">There are none yet.</p>
        ) : (
          <ul aria-label="Earlier imports" className="mt-3 border-t border-line">
            {transfers.map(({ id, kind, state, fileName, createdAt, applied }) => (
              <li key={id} className="border-b border-line py-3">
                <Link
                  href={`/admin/imports/${id}`}
                  className={`${actionLinkStyles} font-semibold wrap-anywhere`}
                >
                  {kind === "restore" ? `Undo of ${fileName}` : fileName}
                </Link>
                <p className="text-slate">
                  {sriLankanTime(new Date(createdAt))}. {stateLabels[state]}.
                  {state !== "review" && ` Stones saved: ${applied}.`}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
