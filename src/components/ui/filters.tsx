import { Icon } from "./icon";
import type { Option } from "./form";

/** One filter with several choices, such as colour. */
export function FilterGroup({
  title,
  name,
  options,
  selected,
  onChange,
}: {
  title: string;
  name: string;
  options: readonly Option[];
  selected: readonly string[];
  onChange: (selected: string[]) => void;
}) {
  return (
    <fieldset className="border-t border-line pt-4">
      <legend className="float-left mb-1 w-full font-semibold">{title}</legend>
      <div className="clear-both">
        {options.map(({ value, label }) => (
          <label
            key={value}
            className="flex min-h-11 cursor-pointer items-center gap-3"
          >
            <input
              type="checkbox"
              name={name}
              value={value}
              checked={selected.includes(value)}
              onChange={(event) =>
                onChange(
                  event.target.checked
                    ? [...selected, value]
                    : selected.filter((item) => item !== value),
                )
              }
              className="size-5 flex-none accent-navy"
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** The filters in force, each removable on its own. */
export function ActiveFilters({
  filters,
  onRemove,
  onClear,
}: {
  filters: readonly Option[];
  onRemove: (value: string) => void;
  onClear: () => void;
}) {
  if (filters.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <ul aria-label="Active filters" className="contents">
        {filters.map(({ value, label }) => (
          <li key={value}>
            <button
              type="button"
              onClick={() => onRemove(value)}
              className="inline-flex min-h-11 cursor-pointer items-center gap-2 border border-control px-3 hover:bg-mist"
            >
              <span className="sr-only">Remove filter:</span>
              {label}
              <Icon name="close" />
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={onClear}
        className="min-h-11 cursor-pointer px-3 underline underline-offset-4"
      >
        Clear all
      </button>
    </div>
  );
}
