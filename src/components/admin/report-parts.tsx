import Link from "next/link";
import type { ReactNode } from "react";
import { NO_DATA } from "@/lib/report";
import { actionLinkStyles } from "../ui/button";

export function ReportSection({
  id,
  title,
  note,
  children,
}: {
  id: string;
  title: string;
  /** What exactly is counted. */
  note?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="min-w-0">
      <h2 id={id} className="text-2xl font-semibold">
        {title}
      </h2>
      {note && <p className="mt-2 max-w-prose text-slate">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export type Bar = {
  key: string;
  label: string;
  /** Beside the label, such as a stone's ID. */
  detail?: string;
  href?: string;
  value: number;
  /** Further figures, one for each extra column. */
  more?: (string | number)[];
};

const cell = "border-b border-line py-3 pl-4 text-right align-baseline tabular-nums";

/**
 * A bar chart that is a table: every bar stands beside its figure, so nothing
 * depends on seeing the bars. They all start at zero and share one scale.
 */
export function BarTable({
  caption,
  columns,
  bars,
}: {
  caption: string;
  /** The label column, the figure drawn as a bar, and any others. */
  columns: string[];
  bars: Bar[];
}) {
  const longest = Math.max(...bars.map(({ value }) => value), 0);
  if (longest === 0) return <NoData />;
  return (
    <table className="w-full">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr className="border-b border-navy text-slate">
          {columns.map((column, index) => (
            <th
              key={column}
              scope="col"
              className={`py-2 font-normal ${index ? "pl-4 text-right" : "text-left"}`}
            >
              {column}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {bars.map(({ key, label, detail, href, value, more = [] }) => (
          <tr key={key}>
            <th scope="row" className="w-full border-b border-line py-3 text-left align-baseline font-normal wrap-anywhere">
              {href ? (
                <Link href={href} className={actionLinkStyles}>
                  {label}
                </Link>
              ) : (
                label
              )}
              {detail && <span className="text-slate"> {detail}</span>}
              <span aria-hidden="true" className="mt-2 block h-2">
                <span
                  className="block h-full bg-navy"
                  style={{ width: `${(value / longest) * 100}%` }}
                />
              </span>
            </th>
            {[value, ...more].map((figure, index) => (
              <td key={columns[index + 1]} className={cell}>
                {figure}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export const NoData = () => (
  <p className="border-y border-line py-4 text-slate">{NO_DATA} for these days.</p>
);

export function Figure({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="flex flex-col bg-white p-5">
      <dt className="order-2 font-semibold">{label}</dt>
      <dd className="order-1 text-4xl font-semibold tabular-nums">{value}</dd>
      <dd className="order-3 text-slate">{note}</dd>
    </div>
  );
}
