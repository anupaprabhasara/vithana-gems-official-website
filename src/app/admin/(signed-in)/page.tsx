import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { StatusLabel } from "@/components/gem/status-label";
import { actionLinkStyles } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
import { publicationLabels } from "@/lib/gem";
import { sriLankanTime } from "@/lib/time";
import { requireAdminPage } from "@/server/admin/access";
import { listDrafts, listRecentGems } from "@/server/admin/gem-views";
import { countInbox } from "@/server/admin/inbox";
import { getStockCounts } from "@/server/admin/stock";
import { logFailure } from "@/server/log";

export const metadata: Metadata = { title: "Overview" };
export const instant = false;

/** Longer lists are one link away. */
const LINES = 5;

export default async function OverviewPage() {
  // A layout is not rendered again on every navigation, so each page checks.
  await requireAdminPage();
  return (
    <>
      <h1 className="text-4xl font-medium sm:text-5xl">Overview</h1>
      <p className="mt-3 flex flex-wrap items-center gap-x-6">
        <span className="text-slate">As of {sriLankanTime(new Date())}, Sri Lankan time</span>
        <Link href="/admin/reports" className={actionLinkStyles}>
          See the reports
        </Link>
      </p>
      <Section id="waiting" title="Waiting for you" loading="Counting enquiries…">
        <Waiting />
      </Section>
      <Section id="stock" title="Stock" loading="Counting gems…">
        <Stock />
      </Section>
      <Section id="drafts" title="Drafts to finish" loading="Reading drafts…">
        <Drafts />
      </Section>
      <Section id="recent" title="Recently changed" loading="Reading gems…">
        <Recent />
      </Section>
    </>
  );
}

function Section({
  id,
  title,
  loading,
  children,
}: {
  id: string;
  title: string;
  loading: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="mt-10">
      <h2 id={id} className="text-2xl font-semibold">
        {title}
      </h2>
      <div className="mt-4">
        <Suspense fallback={<p className="text-slate">{loading}</p>}>{children}</Suspense>
      </div>
    </section>
  );
}

/** One part that cannot be read leaves the others standing. */
async function read<T>(what: string, work: () => Promise<T>): Promise<T | null> {
  try {
    return await work();
  } catch (error) {
    logFailure(`${what} could not be read.`, error);
    return null;
  }
}

function Unavailable({ what }: { what: string }) {
  return (
    <Notice tone="error" title={`${what} are unavailable`}>
      The database could not be read. Reload the page to try again.
    </Notice>
  );
}

type Total = [label: string, count: number, href: string];

/** Each total leads to the list it counts. */
function Totals({ items, urgent = false }: { items: Total[]; urgent?: boolean }) {
  return (
    <ul className="grid grid-cols-2 gap-px border border-line bg-line lg:grid-cols-4">
      {items.map(([label, count, href]) => (
        <li key={href} className="bg-white">
          <Link href={href} className="flex h-full flex-col p-5 hover:bg-mist">
            <span className="text-4xl font-semibold tabular-nums">{count}</span>{" "}
            <span className={urgent && count > 0 ? "font-semibold" : "text-slate"}>{label}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

async function Waiting() {
  const counts = await read("Enquiry counts", countInbox);
  if (!counts) return <Unavailable what="Enquiry counts" />;
  const { quotation, contact } = counts;
  return (
    <Totals
      urgent
      items={[
        ["New quotation requests", quotation.new, "/admin/enquiries?status=new"],
        ["New messages", contact.new, "/admin/enquiries?kind=contact&status=new"],
        ["Quotation follow-ups due or overdue", quotation.due, "/admin/enquiries?due=yes"],
        ["Message follow-ups due or overdue", contact.due, "/admin/enquiries?kind=contact&due=yes"],
      ]}
    />
  );
}

async function Stock() {
  const counts = await read("Stock counts", getStockCounts);
  if (!counts) return <Unavailable what="Stock counts" />;
  const published = "/admin/gems?listing=published&stock=";
  return (
    <Totals
      items={[
        ["Available", counts.available, `${published}available`],
        ["Reserved", counts.reserved, `${published}reserved`],
        ["Sold", counts.sold, `${published}sold`],
        ["Drafts", counts.draft, "/admin/gems?listing=draft"],
      ]}
    />
  );
}

const line = "grid gap-x-8 gap-y-1 border-b border-line py-4 sm:grid-cols-2 sm:items-center";

function GemLink({ id, reference, name }: { id: string; reference: string; name: string }) {
  return (
    <p className="min-w-0 wrap-anywhere">
      <Link href={`/admin/gems/${id}`} className={actionLinkStyles}>
        {name}
      </Link>{" "}
      <span className="text-slate">{reference}</span>
    </p>
  );
}

async function Drafts() {
  const drafts = await read("Drafts", () => listDrafts(LINES));
  if (!drafts) return <Unavailable what="Drafts" />;
  if (drafts.length === 0) return <p className="text-slate">There are no drafts.</p>;
  return (
    <>
      <ul aria-label="Drafts" className="border-t border-line">
        {drafts.map(({ missing, ...gem }) => (
          <li key={gem.id} className={line}>
            <GemLink {...gem} />
            {missing.length === 0 ? (
              <p>Ready to publish</p>
            ) : (
              <ul className="text-slate">
                {missing.map((message) => (
                  <li key={message}>{message}</li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
      <Link
        href="/admin/gems?listing=draft"
        className={`${actionLinkStyles} mt-3`}
      >
        Show all drafts
      </Link>
    </>
  );
}

async function Recent() {
  const gems = await read("Recent changes", () => listRecentGems(LINES));
  if (!gems) return <Unavailable what="Recent changes" />;
  if (gems.length === 0) return <p className="text-slate">No gems yet.</p>;
  return (
    <>
      <ul aria-label="Recently changed gems" className="border-t border-line">
        {gems.map(({ publication, stock, changedAt, ...gem }) => (
          <li key={gem.id} className={line}>
            <GemLink {...gem} />
            <div className="flex flex-wrap items-center gap-x-6">
              <span>{publicationLabels[publication]}</span>
              <StatusLabel stock={stock} />
              <span className="text-slate">{changedAt}</span>
            </div>
          </li>
        ))}
      </ul>
      <Link
        href="/admin/gems"
        className={`${actionLinkStyles} mt-3`}
      >
        Show all gems, last changed first
      </Link>
    </>
  );
}
