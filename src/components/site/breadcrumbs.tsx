import Link from "next/link";
import { breadcrumbData } from "@/lib/seo";
import { JsonLd } from "./json-ld";

/** The trail to this page. The last item is the page itself. */
export function Breadcrumbs({
  trail,
  current,
}: {
  trail: readonly { href: string; label: string }[];
  current: string;
}) {
  return (
    <nav aria-label="Breadcrumb">
      <JsonLd data={breadcrumbData(trail, current)} />
      <ol className="flex flex-wrap items-center gap-x-3 text-slate">
        {trail.map(({ href, label }) => (
          <li key={href} className="flex items-center gap-3">
            <Link
              href={href}
              className="inline-flex min-h-11 min-w-11 items-center underline-offset-4 hover:underline"
            >
              {label}
            </Link>
            <span aria-hidden="true">/</span>
          </li>
        ))}
        <li aria-current="page" className="min-w-0 text-navy wrap-anywhere">
          {current}
        </li>
      </ol>
    </nav>
  );
}
