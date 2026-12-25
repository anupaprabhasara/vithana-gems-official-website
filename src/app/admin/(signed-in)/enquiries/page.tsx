import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/ui/feedback";
import { requireAdminPage } from "@/server/admin/access";
import { listLatestEnquiries } from "@/server/admin/enquiries";

export const metadata: Metadata = { title: "Enquiries" };
export const instant = false;

export default async function EnquiriesPage() {
  await requireAdminPage();
  const enquiries = await listLatestEnquiries();
  return (
    <>
      <h1 className="text-4xl font-medium sm:text-5xl">Enquiries</h1>
      {enquiries.length === 0 ? (
        <div className="mt-8">
          <EmptyState title="No enquiries yet">
            <p>Quotation requests and messages from visitors appear here.</p>
          </EmptyState>
        </div>
      ) : (
        <>
          <p className="mt-4 text-slate">The latest 50, newest first, in Sri Lankan time.</p>
          <ul aria-label="Enquiries" className="mt-6 border-t border-line">
            {enquiries.map(({ reference, kind, name, about, receivedAt }) => (
              <li
                key={reference}
                className="relative grid gap-x-6 gap-y-1 border-b border-line py-4 hover:bg-mist sm:grid-cols-[1fr_2fr_1fr]"
              >
                <div>
                  <Link
                    href={`/admin/enquiries/${reference}`}
                    className="font-semibold decoration-gold decoration-2 underline-offset-4 hover:underline after:absolute after:inset-0"
                  >
                    {reference}
                  </Link>
                  <p className="text-slate">{kind === "quotation" ? "Quotation" : "Message"}</p>
                </div>
                <div className="min-w-0 wrap-anywhere">
                  <p>{name}</p>
                  <p className="text-slate">{about}</p>
                </div>
                <p className="text-slate sm:text-right">{receivedAt}</p>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
