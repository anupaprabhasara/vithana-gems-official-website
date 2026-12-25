import type { Metadata } from "next";
import Link from "next/link";
import { textLinkStyles } from "@/components/ui/button";
import { contentStateLabels, contentTitles, isPageKey } from "@/lib/content";
import { requireAdminPage } from "@/server/admin/access";
import { listContent, listMissingContent } from "@/server/admin/content";

export const metadata: Metadata = { title: "Content" };
export const instant = false;

export default async function ContentPage() {
  await requireAdminPage();
  const [rows, missing] = await Promise.all([listContent(), listMissingContent()]);
  const groups = [
    { id: "site", title: "Whole site", items: rows.filter(({ key }) => !isPageKey(key)) },
    { id: "pages", title: "Pages", items: rows.filter(({ key }) => isPageKey(key)) },
  ];
  return (
    <>
      <h1 className="text-4xl font-medium sm:text-5xl">Content</h1>
      <p className="mt-3 max-w-prose text-slate">
        Saving keeps a private draft. Visitors see a change only after you publish it.
      </p>
      <section aria-labelledby="missing" className="mt-10">
        <h2 id="missing" className="text-2xl font-semibold">
          Before the site opens
        </h2>
        {missing.length === 0 ? (
          <p className="mt-3">Every essential page and contact detail is published.</p>
        ) : (
          <>
            <p className="mt-3">
              {missing.length} essential {missing.length === 1 ? "item is" : "items are"} missing.
            </p>
            <ul className="mt-3 border-t border-line">
              {missing.map(({ key, text }) => (
                <li
                  key={key}
                  className="flex flex-wrap items-center justify-between gap-x-8 border-b border-line py-2"
                >
                  <Link
                    href={`/admin/content/${key}`}
                    className={`${textLinkStyles} inline-flex min-h-11 items-center`}
                  >
                    {contentTitles[key]}
                  </Link>
                  <span className="text-slate">{text}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
      {groups.map(({ id, title, items }) => (
        <section key={id} aria-labelledby={id} className="mt-10">
          <h2 id={id} className="text-2xl font-semibold">
            {title}
          </h2>
          <ul className="mt-3 border-t border-line">
            {items.map(({ key, state, changedAt }) => (
              <li
                key={key}
                className="flex flex-wrap items-center justify-between gap-x-8 border-b border-line py-2"
              >
                <Link
                  href={`/admin/content/${key}`}
                  className={`${textLinkStyles} inline-flex min-h-11 items-center font-semibold`}
                >
                  {contentTitles[key]}
                </Link>
                <span className="text-slate">
                  {contentStateLabels[state]}
                  {changedAt && `. Last change ${changedAt}`}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
