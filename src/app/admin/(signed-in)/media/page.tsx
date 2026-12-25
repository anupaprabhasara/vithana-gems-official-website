import type { Metadata } from "next";
import Link from "next/link";
import { AssetList, CleanupList } from "@/components/admin/media/asset-list";
import { stateLabels } from "@/components/admin/media/labels";
import { LibraryUploader } from "@/components/admin/media/uploader";
import { textLinkStyles } from "@/components/ui/button";
import { EmptyState, Notice } from "@/components/ui/feedback";
import type { AssetState } from "@/lib/media";
import { requireAdminPage } from "@/server/admin/access";
import {
  KEEP_DAYS,
  listAssets,
  listCleanup,
  listGemsForMedia,
} from "@/server/admin/media";
import { mediaAvailable } from "@/server/media/storage";

export const metadata: Metadata = { title: "Media" };
export const instant = false;
/** Seconds. Checking a large photograph takes a while. */
export const maxDuration = 60;

const tabs: AssetState[] = ["quarantined", "approved", "pending", "withdrawn", "rejected"];

export default async function MediaPage({ searchParams }: PageProps<"/admin/media">) {
  await requireAdminPage();
  const query = await searchParams;
  const cleanup = query.show === "unused";
  const state = tabs.find((tab) => tab === query.show) ?? "quarantined";
  const page = Math.min(Math.max(Math.trunc(Number(query.page)) || 1, 1), 10_000);
  const available = mediaAvailable();
  const [unused, library, gems] = await Promise.all([
    cleanup ? listCleanup() : null,
    cleanup ? null : listAssets({ state, page }),
    listGemsForMedia(),
  ]);
  const links = [
    ...tabs.map((tab) => ({ show: tab as string, label: stateLabels[tab] })),
    { show: "unused", label: "Unused files" },
  ];
  const showing = cleanup ? "unused" : state;

  return (
    <>
      <h1 className="text-4xl font-medium sm:text-5xl">Media</h1>
      <section aria-labelledby="add" className="mt-8">
        <h2 id="add" className="mb-4 text-2xl font-semibold">
          Add files
        </h2>
        {available ? (
          <LibraryUploader />
        ) : (
          <Notice tone="error" title="File storage is not set up">
            Files cannot be uploaded or shown until both stores are connected. The steps are in
            docs/vithana/MEDIA.md.
          </Notice>
        )}
      </section>

      {gems.length > 0 && (
        <section aria-labelledby="listings" className="mt-12">
          <h2 id="listings" className="text-2xl font-semibold">
            Photographs by listing
          </h2>
          <p className="text-slate">The 50 listings changed most recently.</p>
          <ul className="mt-3 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
            {gems.map((gem) => (
              <li key={gem.id}>
                <Link
                  href={`/admin/gems/${gem.id}/photos`}
                  className={`${textLinkStyles} inline-flex min-h-11 items-center`}
                >
                  {gem.reference}, {gem.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="library" className="mt-12">
        <h2 id="library" className="text-2xl font-semibold">
          Library
        </h2>
        <nav aria-label="Library" className="mt-3 border-b border-line">
          <ul className="flex flex-wrap gap-x-6">
            {links.map(({ show, label }) => (
              <li key={show}>
                <Link
                  href={`/admin/media?show=${show}`}
                  aria-current={show === showing ? "page" : undefined}
                  className="flex min-h-11 items-center border-b-2 border-transparent hover:border-gold aria-[current]:border-gold aria-[current]:font-semibold"
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="mt-4">
          {unused && (
            <p className="max-w-prose text-slate">
              Files that no listing uses: refused or withdrawn for more than {KEEP_DAYS} days, or
              never finished. Nothing is deleted unless you select it here.
            </p>
          )}
          {(unused ?? library?.assets)?.length === 0 ? (
            <EmptyState title="No files here">
              <p>{unused ? "There is nothing to clean up." : "Choose another list above."}</p>
            </EmptyState>
          ) : unused ? (
            <CleanupList assets={unused} />
          ) : (
            <AssetList key={`${state}-${page}`} assets={library!.assets} />
          )}
        </div>
        {library && library.pages > 1 && (
          <nav aria-label="Pages" className="mt-8 flex items-center gap-6">
            {page > 1 && (
              <Link href={`/admin/media?show=${state}&page=${page - 1}`} className={textLinkStyles}>
                Previous
              </Link>
            )}
            <span>
              Page {page} of {library.pages}
            </span>
            {page < library.pages && (
              <Link href={`/admin/media?show=${state}&page=${page + 1}`} className={textLinkStyles}>
                Next
              </Link>
            )}
          </nav>
        )}
      </section>
    </>
  );
}
