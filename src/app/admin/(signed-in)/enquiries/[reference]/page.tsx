import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import {
  FollowUpForm,
  NoteForm,
  StateControls,
  StoneControls,
} from "@/components/admin/enquiries/enquiry-controls";
import { ErasureForm } from "@/components/admin/privacy-controls";
import { WhenReady } from "@/components/admin/when-ready";
import { actionLinkStyles, buttonStyles } from "@/components/ui/button";
import type { ContactMethod } from "@/lib/enquiry";
import { requireAdminPage } from "@/server/admin/access";
import { getEnquiry } from "@/server/admin/enquiries";

export const metadata: Metadata = { title: "Enquiry" };
export const instant = false;

const linkLabels: Record<ContactMethod, string> = {
  email: "Write an email",
  whatsapp: "Open WhatsApp",
  phone: "Call",
};

export default async function EnquiryPage({
  params,
}: PageProps<"/admin/enquiries/[reference]">) {
  await requireAdminPage();
  const enquiry = await getEnquiry((await params).reference);
  if (!enquiry) notFound();
  const { reference, revision, kind, state, facts, message, stone } = enquiry;
  return (
    <>
      <Link
        href={kind === "quotation" ? "/admin/enquiries" : "/admin/enquiries?kind=contact"}
        className={actionLinkStyles}
      >
        Back to enquiries
      </Link>
      <h1 className="mt-4 text-4xl font-medium sm:text-5xl">{reference}</h1>
      <p className="mt-2 text-slate">
        {kind === "quotation" ? "Quotation request" : "General message"}
      </p>
      {enquiry.erasedAt && (
        <p role="status" className="mt-2 font-semibold">
          The personal details were removed on {enquiry.erasedAt}.
        </p>
      )}
      <div className="grid gap-x-12 lg:grid-cols-[3fr_2fr]">
        <div className="min-w-0">
          <Section id="request" title="What the visitor sent">
            <dl className="border-t border-line">
              {facts.map(([label, value]) => (
                <div
                  key={label}
                  className="grid gap-x-6 border-b border-line py-3 sm:grid-cols-[14rem_1fr]"
                >
                  <dt className="text-slate">{label}</dt>
                  <dd className="wrap-anywhere">{value}</dd>
                </div>
              ))}
            </dl>
            {message && (
              <p className="mt-6 max-w-prose whitespace-pre-line wrap-anywhere">{message}</p>
            )}
          </Section>
          {!enquiry.erasedAt && (
            <>
              <Section id="contact" title="Contact">
                {enquiry.preferred && (
                  <p>
                    Preferred: <strong className="font-semibold">{enquiry.preferred}</strong>
                  </p>
                )}
                <ul className="mt-4 flex flex-col gap-4">
                  {enquiry.links.map(({ method, href, value }, index) => (
                    <li key={method} className="flex flex-wrap items-center gap-x-4 gap-y-2">
                      <a
                        href={href}
                        {...(method === "whatsapp" && { target: "_blank", rel: "noreferrer" })}
                        className={index === 0 ? buttonStyles.primary : buttonStyles.secondary}
                      >
                        {linkLabels[method]}
                      </a>
                      <span className="wrap-anywhere">{value}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-4 text-slate">
                  These open your own apps. Nothing is sent until you send it, and the status here does
                  not change by itself.
                </p>
              </Section>
              <Section id="notes" title="Private notes">
                <WhenReady>
                  <NoteForm reference={reference} />
                </WhenReady>
                {enquiry.notes.length > 0 && (
                  <ul aria-label="Notes" className="mt-6 border-t border-line">
                    {enquiry.notes.map(({ at, text }, index) => (
                      <li key={enquiry.notes.length - index} className="border-b border-line py-3">
                        <p className="text-slate">{at}</p>
                        <p className="whitespace-pre-line wrap-anywhere">{text}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </Section>
              <Section id="personal" title="Personal details">
                <WhenReady>
                  <ErasureForm reference={reference} />
                </WhenReady>
              </Section>
            </>
          )}
        </div>
        <div className="min-w-0">
          <Section id="status" title="Status">
            <WhenReady>
              <StateControls {...{ reference, revision, kind, state }} />
            </WhenReady>
          </Section>
          {stone && (
            <Section id="stone" title="The stone today">
              <WhenReady>
                <StoneControls stone={stone} won={state === "won"} />
              </WhenReady>
            </Section>
          )}
          {!enquiry.erasedAt && (
            <Section id="follow-up" title="Next follow-up">
              <p role="status" className="mb-4">
                {enquiry.followUpText
                  ? `${enquiry.followUpText}${enquiry.followUpDue ? " (due)" : ""}`
                  : "None planned"}
              </p>
              <WhenReady>
                <FollowUpForm
                  {...{ reference, revision }}
                  followUpOn={enquiry.followUpOn}
                  today={enquiry.today}
                />
              </WhenReady>
            </Section>
          )}
          <Section id="history" title="History">
            <ol aria-label="History" className="border-t border-line">
              {[{ at: facts[0][1], text: "Received" }, ...enquiry.history].map(
                ({ at, text }, index) => (
                  <li key={index} className="border-b border-line py-3">
                    <p>{text}</p>
                    <p className="text-slate">{at}</p>
                  </li>
                ),
              )}
            </ol>
          </Section>
        </div>
      </div>
    </>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-10">
      <h2 id={id} className="mb-4 text-2xl font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}
