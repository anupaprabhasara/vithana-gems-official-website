"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition, type ReactNode, type SubmitEvent } from "react";
import { useCurrency } from "@/components/currency";
import { buttonStyles } from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import { FilterGroup } from "@/components/ui/filters";
import { TextField } from "@/components/ui/form";
import {
  catalogueHref,
  filterTitles,
  listFilters,
  parseCatalogueQuery,
  withoutFilters,
  type CatalogueQuery,
  type Facets,
} from "@/lib/catalogue";
import { formatMeasure } from "@/lib/gem";
import { moneyText } from "@/lib/money";

type Props = {
  /** What the results on this page answer. */
  query: CatalogueQuery;
  facets: Facets;
};

/** Beside the results on wide screens, and in a drawer on others. */
export function FilterPanel(
  props: Props & {
    applied: number;
    /** What stands beside the button on small screens. */
    beside: ReactNode;
  },
) {
  const { applied, beside, ...panel } = props;
  return (
    <>
      {/* The drawer and the menu are closed while the stones they asked for are on the way. */}
      <div className="flex items-start gap-3 transition-opacity has-data-pending:opacity-60 lg:hidden">
        <Drawer
          label="Filters"
          icon="filter"
          trigger={applied ? `Filters (${applied})` : "Filters"}
          triggerClassName={`${buttonStyles.secondary} flex-none px-4!`}
          surface="surface-white"
        >
          <h2 className="text-3xl font-semibold">Filters</h2>
          <FilterForm {...panel} />
        </Drawer>
        {beside}
      </div>
      <aside aria-label="Filters" className="hidden lg:block">
        <h2 className="mb-4 text-3xl font-semibold">Filters</h2>
        <FilterForm {...panel} />
      </aside>
    </>
  );
}

/** Next.js keeps a page that was left. Going back must show what its address says. */
const resetOnHide = (form: HTMLFormElement | null) => () => form?.reset();

/** Without a script, this is an ordinary form that opens the same address. */
function FilterForm({ query, facets }: Props) {
  const router = useRouter();
  const { currency } = useCurrency();
  const [applying, startApplying] = useTransition();
  const { q, category, sort, lists, report } = query;
  const cleared = catalogueHref({ ...withoutFilters(query), q, sort }, currency);

  function apply(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const params: Record<string, string[]> = {};
    for (const [name, value] of data) (params[name] ??= []).push(String(value));
    const next = parseCatalogueQuery(params);
    // The address names a currency only where it needs one.
    startApplying(() =>
      router.push(catalogueHref({ ...next, currency: query.currency }, currency)),
    );
  }

  const groups = listFilters.filter((key) => facets.lists[key].length > 0);
  return (
    <form
      // New results or another currency start from what is in force.
      key={`${currency} ${catalogueHref(query, currency)}`}
      ref={resetOnHide}
      action="/gems"
      autoComplete="off"
      aria-label="Filter gemstones"
      onSubmit={apply}
      className="flex flex-col gap-6"
    >
      {applying && <span hidden data-pending />}
      {q && <input type="hidden" name="q" value={q} />}
      {category && <input type="hidden" name="category" value={category} />}
      <input type="hidden" name="sort" value={sort} />
      <input type="hidden" name="currency" value={currency} />
      <Range
        title={`Price in ${currency}`}
        names={["minPrice", "maxPrice"]}
        values={[query.minPrice, query.maxPrice].map((minor) =>
          minor === null ? "" : moneyText(minor).replace(/\.00$/, ""),
        )}
        pattern="\s*(\d{1,12}|\d{1,3}(,\d{3}){1,4})(\.\d{1,2})?\s*"
        example="An amount in figures, for example 1,250 or 1250.50"
        hint="Stones without a listed price are left out."
      />
      <Range
        title="Weight in carats"
        names={["minCarat", "maxCarat"]}
        values={[query.minCarat, query.maxCarat].map((milli) =>
          milli === null ? "" : formatMeasure(milli),
        )}
        pattern="\s*\d{1,6}(\.\d{1,3})?\s*"
        example="A weight in figures, for example 1.5"
      />
      <div className="border-b border-line">
        {groups.map((key) => (
          <FilterGroup
            key={key}
            title={filterTitles[key]}
            name={key}
            options={facets.lists[key]}
            selected={lists[key] ?? []}
          />
        ))}
        <label className="flex min-h-12 cursor-pointer items-center gap-3 border-t border-line pl-1">
          <input
            type="checkbox"
            name="report"
            value="yes"
            defaultChecked={report}
            className="size-5 flex-none accent-navy"
          />
          <span>
            With a laboratory report <span className="text-slate">({facets.reports})</span>
          </span>
        </label>
      </div>
      <div className="sticky-bar -mb-2 flex flex-wrap gap-3 bg-white py-3">
        <button
          type="submit"
          aria-busy={applying}
          className={`${buttonStyles.primary} flex-1 aria-busy:opacity-60`}
        >
          Apply
        </button>
        <Link
          href={cleared}
          onClick={(event) => event.currentTarget.closest("form")?.reset()}
          className={`${buttonStyles.secondary} flex-1`}
        >
          Reset
        </Link>
      </div>
    </form>
  );
}

function Range({
  title,
  names,
  values,
  pattern,
  example,
  hint,
}: {
  title: string;
  names: [from: string, to: string];
  values: string[];
  pattern: string;
  example: string;
  hint?: string;
}) {
  return (
    <fieldset>
      <legend className="mb-2 font-semibold">{title}</legend>
      <div className="grid grid-cols-2 gap-3">
        {["From", "To"].map((label, index) => (
          <TextField
            key={label}
            label={label}
            marker=""
            aria-label={`${title}, ${label.toLowerCase()}`}
            name={names[index]}
            defaultValue={values[index]}
            inputMode="decimal"
            maxLength={20}
            pattern={pattern}
            title={example}
          />
        ))}
      </div>
      {hint && <p className="mt-2 text-slate">{hint}</p>}
    </fieldset>
  );
}
