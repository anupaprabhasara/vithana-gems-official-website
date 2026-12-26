import Link from "next/link";
import type { FilterOption } from "@/lib/catalogue";
import { Icon } from "./icon";

/** One filter with several choices, such as colour. Part of a form. */
export function FilterGroup({
  title,
  name,
  options,
  selected,
}: {
  title: string;
  name: string;
  options: readonly FilterOption[];
  /** In force when the page was made. */
  selected: readonly string[];
}) {
  return (
    <details open={selected.length > 0} className="group border-t border-line">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between font-semibold [&::-webkit-details-marker]:hidden">
        {title}
        <span className="group-open:rotate-180">
          <Icon name="down" />
        </span>
      </summary>
      {/* Seven and a half choices: the half one shows that there are more below. */}
      <div role="group" aria-label={title} className="max-h-82.5 overflow-y-auto pb-3 pl-1">
        {options.map(({ value, label, count }) => (
          <label key={value} className="flex min-h-11 cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              name={name}
              value={value}
              defaultChecked={selected.includes(value)}
              className="size-5 flex-none accent-navy"
            />
            <span className="min-w-0 wrap-anywhere">
              {label} <span className="text-slate">({count})</span>
            </span>
          </label>
        ))}
      </div>
    </details>
  );
}

/** The filters in force, each removable on its own. */
export function ActiveFilters({
  filters,
  clearHref,
}: {
  /** `href` leads to the same results without this filter. */
  filters: readonly { label: string; href: string }[];
  clearHref: string;
}) {
  if (filters.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <ul aria-label="Active filters" className="contents">
        {filters.map(({ label, href }) => (
          <li key={label} className="max-w-full min-w-0">
            <Link
              href={href}
              className="inline-flex min-h-11 max-w-full items-center gap-2 border border-control px-3 py-1 hover:bg-mist"
            >
              <span className="sr-only">Remove filter:</span>
              <span className="min-w-0 wrap-anywhere">{label}</span>
              <Icon name="close" />
            </Link>
          </li>
        ))}
      </ul>
      <Link
        href={clearHref}
        className="inline-flex min-h-11 items-center px-3 underline underline-offset-4"
      >
        Clear all
      </Link>
    </div>
  );
}
