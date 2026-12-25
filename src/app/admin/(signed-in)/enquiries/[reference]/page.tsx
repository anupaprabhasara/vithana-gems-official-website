import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { textLinkStyles } from "@/components/ui/button";
import { requireAdminPage } from "@/server/admin/access";
import { getEnquiry } from "@/server/admin/enquiries";

export const metadata: Metadata = { title: "Enquiry" };
export const instant = false;

export default async function EnquiryPage({
  params,
}: PageProps<"/admin/enquiries/[reference]">) {
  await requireAdminPage();
  const enquiry = await getEnquiry((await params).reference);
  if (!enquiry) notFound();
  const { reference, kind, facts, message } = enquiry;
  return (
    <>
      <Link href="/admin/enquiries" className={textLinkStyles}>
        Back to enquiries
      </Link>
      <h1 className="mt-4 text-4xl font-medium sm:text-5xl">{reference}</h1>
      <p className="mt-2 text-slate">
        {kind === "quotation" ? "Quotation request" : "General message"}
      </p>
      <Facts rows={facts} />
      {message && (
        <section aria-labelledby="message" className="mt-10">
          <h2 id="message" className="text-2xl font-semibold">
            Message
          </h2>
          <p className="mt-3 max-w-prose whitespace-pre-line wrap-anywhere">{message}</p>
        </section>
      )}
    </>
  );
}

function Facts({ rows }: { rows: [label: string, value: string][] }) {
  return (
    <dl className="mt-6 max-w-3xl border-t border-line">
      {rows.map(([label, value]) => (
        <div
          key={label}
          className="grid gap-x-6 border-b border-line py-3 sm:grid-cols-[14rem_1fr]"
        >
          <dt className="text-slate">{label}</dt>
          <dd className="wrap-anywhere">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
