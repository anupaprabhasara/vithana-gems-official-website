import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { z } from "zod";
import { actionLinkStyles, buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/feedback";
import { SelectField, TextField } from "@/components/ui/form";
import { enquiryKinds, enquiryStates, type EnquiryKind } from "@/lib/enquiry";
import { stateLabels } from "@/lib/inbox";
import { requireAdminPage } from "@/server/admin/access";
import {
  listEnquiries,
  type EnquiryListQuery,
  type EnquiryRow,
} from "@/server/admin/enquiries";
import { countInbox } from "@/server/admin/inbox";

export const metadata: Metadata = { title: "Enquiries" };
export const instant = false;

const PATH = "/admin/enquiries";
const kindLabels: Record<EnquiryKind, string> = {
  quotation: "Quotation requests",
  contact: "General messages",
};

/** Anything unexpected in the address falls back to showing everything. */
function readQuery(query: Record<string, string | string[] | undefined>): EnquiryListQuery {
  const text = (key: string) => (typeof query[key] === "string" ? query[key].trim() : "");
  const day = (key: string) => z.iso.date().safeParse(text(key)).data ?? null;
  const kind = enquiryKinds.find((value) => value === text("kind")) ?? "quotation";
  return {
    kind,
    search: text("q").slice(0, 80),
    state: enquiryStates[kind].find((value) => value === text("status")) ?? "any",
    from: day("from"),
    to: day("to"),
    due: text("due") === "yes",
    page: Math.min(Math.max(Math.trunc(Number(text("page"))) || 1, 1), 10_000),
  };
}

function address({ kind, search, state, from, to, due }: EnquiryListQuery, page: number) {
  const parts = new URLSearchParams();
  if (kind !== "quotation") parts.set("kind", kind);
  if (search) parts.set("q", search);
  if (state !== "any") parts.set("status", state);
  if (from) parts.set("from", from);
  if (to) parts.set("to", to);
  if (due) parts.set("due", "yes");
  if (page > 1) parts.set("page", String(page));
  return `${PATH}${parts.size ? `?${parts}` : ""}`;
}

export default async function EnquiriesPage({ searchParams }: PageProps<"/admin/enquiries">) {
  await requireAdminPage();
  const query = readQuery(await searchParams);
  const { kind } = query;
  const [{ enquiries, total, pages }, counts] = await Promise.all([
    listEnquiries(query),
    countInbox(),
  ]);
  const everything = kind === "quotation" ? PATH : `${PATH}?kind=${kind}`;
  const filtered = address(query, 1) !== everything;

  return (
    <>
      <h1 className="text-4xl font-medium sm:text-5xl">Enquiries</h1>
      <nav aria-label="Kinds of enquiry" className="mt-6 border-b border-line">
        <ul className="flex flex-wrap gap-x-8">
          {enquiryKinds.map((value) => (
            <li key={value}>
              <Link
                href={value === "quotation" ? PATH : `${PATH}?kind=${value}`}
                aria-current={value === kind ? "page" : undefined}
                className="flex min-h-11 items-center gap-2 border-b-2 border-transparent hover:border-gold aria-[current]:border-gold aria-[current]:font-semibold"
              >
                {kindLabels[value]}
                {counts[value].new > 0 && (
                  <span className="text-slate tabular-nums">({counts[value].new} new)</span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <Form
        // The fields start again from the address after every navigation.
        key={address(query, 1)}
        action={PATH}
        role="search"
        aria-label="Enquiries"
        className="mt-8 grid grid-cols-[minmax(0,1fr)] items-end gap-4 min-[23rem]:grid-cols-[repeat(2,minmax(0,1fr))] lg:grid-cols-[2fr_1fr_1fr_1fr_1fr_auto]"
      >
        {kind !== "quotation" && <input type="hidden" name="kind" value={kind} />}
        <TextField
          marker=""
          type="search"
          name="q"
          label="Search"
          placeholder={kind === "quotation" ? "Reference or gem" : "Reference or subject"}
          defaultValue={query.search}
          maxLength={80}
        />
        <SelectField
          name="status"
          label="Status"
          defaultValue={query.state}
          options={[
            { value: "any", label: "Any" },
            ...enquiryStates[kind].map((value) => ({ value, label: stateLabels[value] })),
          ]}
        />
        <SelectField
          name="due"
          label="Follow-up"
          defaultValue={query.due ? "yes" : ""}
          options={[
            { value: "", label: "Any" },
            { value: "yes", label: "Due" },
          ]}
        />
        <TextField
          marker=""
          type="date"
          name="from"
          label="Received from"
          defaultValue={query.from ?? ""}
        />
        <TextField
          marker=""
          type="date"
          name="to"
          label="Received until"
          defaultValue={query.to ?? ""}
        />
        <button type="submit" className={buttonStyles.secondary}>
          Show
        </button>
      </Form>

      <p className="mt-8 flex flex-wrap items-center gap-x-6">
        <span>{total === 1 ? "1 enquiry" : `${total} enquiries`}</span>
        {filtered && (
          <Link href={everything} className={actionLinkStyles}>
            Clear search and filters
          </Link>
        )}
      </p>
      {enquiries.length === 0 ? (
        <div className="mt-4">
          <EmptyState title={filtered ? "No matching enquiries" : "Nothing here yet"}>
            <p>
              {filtered
                ? "Try another search, or clear the filters."
                : kind === "quotation"
                  ? "Quotation requests from visitors appear here."
                  : "Messages from the contact page appear here."}
            </p>
          </EmptyState>
        </div>
      ) : (
        <ul aria-label="Enquiries" className="mt-4 border-t border-line">
          {enquiries.map((enquiry) => (
            <Row key={enquiry.reference} enquiry={enquiry} />
          ))}
        </ul>
      )}
      {pages > 1 && (
        <nav aria-label="Pages" className="mt-8 flex items-center gap-6">
          {query.page > 1 && (
            <Link href={address(query, query.page - 1)} className={actionLinkStyles}>
              Previous
            </Link>
          )}
          <span>
            Page {query.page} of {pages}
          </span>
          {query.page < pages && (
            <Link href={address(query, query.page + 1)} className={actionLinkStyles}>
              Next
            </Link>
          )}
        </nav>
      )}
    </>
  );
}

function Row({ enquiry }: { enquiry: EnquiryRow }) {
  const { reference, name, about, amounts, state, receivedAt, followUp } = enquiry;
  return (
    <li className="relative grid gap-x-6 gap-y-1 border-b border-line py-4 hover:bg-mist sm:grid-cols-[1fr_2fr_1fr]">
      <div>
        <Link
          href={`${PATH}/${reference}`}
          className="font-semibold decoration-gold decoration-2 underline-offset-4 hover:underline after:absolute after:inset-0"
        >
          {reference}
        </Link>
        <p className={state === "new" ? "font-semibold" : "text-slate"}>{stateLabels[state]}</p>
      </div>
      <div className="min-w-0 wrap-anywhere">
        <p>{about}</p>
        <p className="text-slate">{name}</p>
        {amounts && <p className="tabular-nums">{amounts}</p>}
      </div>
      <div className="sm:text-right">
        <p className="text-slate">{receivedAt}</p>
        {followUp && (
          <p className={followUp.due ? "font-semibold" : "text-slate"}>
            {followUp.due ? "Follow-up due" : "Follow up"} {followUp.day}
          </p>
        )}
      </div>
    </li>
  );
}
