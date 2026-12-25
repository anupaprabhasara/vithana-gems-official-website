import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  RetentionControls,
  TestimonialHistoryControls,
} from "@/components/admin/privacy-controls";
import { actionLinkStyles } from "@/components/ui/button";
import { requireAdminPage } from "@/server/admin/access";
import {
  countTestimonialHistory,
  listPrivacyEvents,
  planRetention,
} from "@/server/admin/privacy";

export const metadata: Metadata = { title: "Personal data" };
export const instant = false;
/** Seconds. Each request is checked again before its details are removed. */
export const maxDuration = 60;

export default async function PrivacyPage() {
  await requireAdminPage();
  const [plan, history, events] = await Promise.all([
    planRetention(),
    countTestimonialHistory(),
    listPrivacyEvents(),
  ]);
  const { months, confirmed, total, due } = plan;
  return (
    <>
      <h1 className="text-4xl font-medium sm:text-5xl">Personal data</h1>
      <p className="mt-3 max-w-prose text-slate">
        Nothing is removed by itself. To remove the details of one person, open their request.
        Backups made earlier still hold what you remove here.
      </p>
      <p>
        <Link href="/admin/enquiries" className={actionLinkStyles}>
          Find a request
        </Link>
      </p>
      <Section id="retention" title="Older requests">
        {months === null ? (
          <p>No period is chosen, so every request is kept.</p>
        ) : (
          <>
            <p role="status">
              {total === 1 ? "1 request has" : `${total} requests have`} not changed for {months}{" "}
              months.
              {!confirmed &&
                " This is only a trial run: nothing can be removed until the period is confirmed in Settings."}
            </p>
            {due.length > 0 && (
              <ul
                aria-label="Older requests"
                className="mt-4 max-h-96 overflow-y-auto border-y border-line"
                tabIndex={0}
              >
                {due.map(({ reference, changedAt }) => (
                  <li key={reference} className="flex flex-wrap items-center gap-x-6">
                    <Link href={`/admin/enquiries/${reference}`} className={actionLinkStyles}>
                      {reference}
                    </Link>
                    <span className="text-slate">Last changed {changedAt}</span>
                  </li>
                ))}
              </ul>
            )}
            {confirmed && due.length > 0 && (
              <RetentionControls references={due.map(({ reference }) => reference)} />
            )}
          </>
        )}
        <p className="mt-2">
          <Link href="/admin/settings" className={actionLinkStyles}>
            Choose or confirm the period
          </Link>
        </p>
      </Section>
      <Section id="testimonials" title="Earlier testimonials">
        <p>
          {history.earlier === 0
            ? "No earlier versions are kept."
            : `${history.earlier} earlier ${history.earlier === 1 ? "version is" : "versions are"} kept. They can hold names and notes of buyers that you have since taken out.`}
        </p>
        {history.earlier > 0 && <TestimonialHistoryControls revision={history.revision} />}
      </Section>
      <Section id="record" title="Record of removals">
        {events.length === 0 ? (
          <p className="text-slate">Nothing has been removed yet.</p>
        ) : (
          <ul aria-labelledby="record" className="border-t border-line">
            {events.map(({ id, at, text }) => (
              <li key={id} className="border-b border-line py-3">
                <p>{text}</p>
                <p className="text-slate">{at}</p>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-10 max-w-3xl">
      <h2 id={id} className="mb-4 text-2xl font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}
