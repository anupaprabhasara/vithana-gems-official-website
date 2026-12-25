"use client";

import {
  classificationLabels,
  publicationLabels,
  stockLabels,
  transparencyLabels,
  treatmentLabels,
} from "@/lib/gem";
import {
  gemFormLabels,
  type GemForm,
  type GemFormField,
  type SavedGem,
} from "@/lib/gem-form";
import type { CategoryView } from "@/server/admin/categories";
import { buttonStyles } from "../../ui/button";
import { Notice } from "../../ui/feedback";

/** Shows what a newer version changed, beside what was typed here. */
export function ConflictNotice({
  base,
  saved,
  edits,
  categories,
  onResolve,
}: {
  base: SavedGem;
  saved: SavedGem;
  edits: Partial<GemForm>;
  categories: CategoryView[];
  onResolve: (keepMine: boolean) => void;
}) {
  const show = (field: GemFormField, value: string | boolean) => {
    if (typeof value === "boolean") return value ? "Yes" : "No";
    if (!value) return "Blank";
    if (field.endsWith("File")) return "Another file";
    const labels: Record<string, string> =
      field === "category"
        ? Object.fromEntries(categories.map(({ id, name }) => [id, name]))
        : field === "treatment"
          ? treatmentLabels
          : field === "classification"
            ? classificationLabels
            : field === "transparency"
              ? transparencyLabels
              : {};
    return labels[value] ?? value;
  };
  const rows = (Object.keys(gemFormLabels) as GemFormField[])
    .filter((field) => saved.values[field] !== base.values[field])
    .map((field) => {
      const mine = edits[field];
      return {
        label: gemFormLabels[field],
        before: show(field, base.values[field]),
        now: show(field, saved.values[field]),
        mine: mine === undefined ? "Not changed" : show(field, mine),
      };
    });
  if (saved.stock !== base.stock) {
    rows.push({
      label: "Availability",
      before: stockLabels[base.stock],
      now: stockLabels[saved.stock],
      mine: "Not changed",
    });
  }
  if (saved.publication !== base.publication) {
    rows.push({
      label: "Listing",
      before: publicationLabels[base.publication],
      now: publicationLabels[saved.publication],
      mine: "Not changed",
    });
  }

  return (
    <Notice tone="error" title="This gem was changed elsewhere, so nothing was saved">
      {rows.length === 0 ? (
        <p>Only its photographs or report changed.</p>
      ) : (
        <ul aria-label="Changed elsewhere" className="mt-2 border-t border-line">
          {rows.map((row) => (
            <li key={row.label} className="border-b border-line py-2 text-navy">
              <p className="font-semibold">{row.label}</p>
              <dl className="grid gap-x-6 sm:grid-cols-3">
                {(
                  [
                    ["Before", row.before],
                    ["Saved now", row.now],
                    ["Yours", row.mine],
                  ] as const
                ).map(([label, value]) => (
                  <div key={label} className="min-w-0">
                    <dt className="text-slate">{label}</dt>
                    <dd className="line-clamp-4 wrap-anywhere">{value}</dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" onClick={() => onResolve(true)} className={buttonStyles.primary}>
          Keep my changes
        </button>
        <button type="button" onClick={() => onResolve(false)} className={buttonStyles.secondary}>
          Use the saved version
        </button>
      </div>
      <p className="mt-2">
        Keeping yours replaces only the fields you changed. You can check them before saving.
      </p>
    </Notice>
  );
}
