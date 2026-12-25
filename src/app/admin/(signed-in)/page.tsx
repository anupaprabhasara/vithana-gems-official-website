import type { Metadata } from "next";
import { Suspense } from "react";
import { Notice } from "@/components/ui/feedback";
import { requireAdminPage } from "@/server/admin/access";
import { getStockCounts, type StockCounts } from "@/server/admin/stock";

export const metadata: Metadata = { title: "Overview" };
export const instant = false;

export default async function OverviewPage() {
  // A layout is not rendered again on every navigation, so each page checks.
  await requireAdminPage();
  return (
    <>
      <h1 className="text-4xl font-medium sm:text-5xl">Overview</h1>
      <section aria-labelledby="stock" className="mt-8">
        <h2 id="stock" className="text-2xl font-semibold">
          Stock
        </h2>
        <div className="mt-4">
          <Suspense fallback={<p className="text-slate">Counting gems…</p>}>
            <Stock />
          </Suspense>
        </div>
      </section>
    </>
  );
}

const labels: [keyof StockCounts, string][] = [
  ["available", "Available"],
  ["reserved", "Reserved"],
  ["sold", "Sold"],
  ["draft", "Drafts"],
];

async function Stock() {
  const counts = await getStockCounts().catch((error: unknown) => {
    console.error("Stock counts failed.", error);
    return null;
  });
  if (!counts) {
    return (
      <Notice tone="error" title="Stock counts are unavailable">
        The database could not be read. Reload the page to try again.
      </Notice>
    );
  }
  return (
    <dl className="grid grid-cols-2 gap-px border border-line bg-line lg:grid-cols-4">
      {labels.map(([key, label]) => (
        <div key={key} className="flex flex-col-reverse bg-white p-5">
          <dt className="text-slate">{label}</dt>
          <dd className="text-4xl font-semibold tabular-nums">{counts[key]}</dd>
        </div>
      ))}
    </dl>
  );
}
