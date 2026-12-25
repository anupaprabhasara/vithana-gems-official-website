import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import {
  BarTable,
  Figure,
  NoData,
  ReportSection,
  type Bar,
} from "@/components/admin/report-parts";
import { buttonStyles } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
import { TextField } from "@/components/ui/form";
import type { EnquiryKind } from "@/lib/enquiry";
import { stateLabels } from "@/lib/inbox";
import type { Vital } from "@/lib/measure";
import {
  lastDays,
  NO_DATA,
  perHundred,
  presets,
  rateText,
  readPeriod,
  waitText,
  type Period,
} from "@/lib/report";
import { dayText, sriLankanDay, sriLankanTime } from "@/lib/time";
import { requireAdminPage } from "@/server/admin/access";
import { getBusinessReport, type BusinessReport } from "@/server/admin/business-report";

export const metadata: Metadata = { title: "Reports" };
export const instant = false;

const PATH = "/admin/reports";
const address = ({ from, to }: Period) => `${PATH}?${new URLSearchParams({ from, to })}`;

export default async function ReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  await requireAdminPage();
  const now = new Date();
  const today = sriLankanDay(now);
  const { shortened, ...period } = readPeriod(await searchParams, today);
  const report = await getBusinessReport(period);
  const { countedSince } = report;

  return (
    <>
      <h1 className="text-4xl font-medium sm:text-5xl">Reports</h1>
      <nav aria-label="Period" className="mt-6">
        <ul className="flex flex-wrap gap-x-6">
          {presets.map((days) => {
            const choice = lastDays(days, today);
            const chosen = choice.from === period.from && choice.to === period.to;
            return (
              <li key={days}>
                <Link
                  href={address(choice)}
                  aria-current={chosen ? "true" : undefined}
                  className="flex min-h-11 items-center border-b-2 border-transparent hover:border-gold aria-[current]:border-gold aria-[current]:font-semibold"
                >
                  Last {days} days
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <Form
        key={address(period)}
        action={PATH}
        aria-label="Other days"
        className="mt-4 grid items-end gap-4 sm:grid-cols-[12rem_12rem_auto] sm:justify-start"
      >
        <TextField marker="" type="date" name="from" label="From" max={today} defaultValue={period.from} />
        <TextField marker="" type="date" name="to" label="Until" max={today} defaultValue={period.to} />
        <button type="submit" className={buttonStyles.secondary}>
          Show
        </button>
      </Form>
      <p className="mt-6">
        <span className="font-semibold">
          {period.from === period.to
            ? dayText(period.from)
            : `${dayText(period.from)} to ${dayText(period.to)}`}
        </span>
        , whole days in Sri Lanka.{" "}
        <span className="text-slate">Last updated {sriLankanTime(now)}.</span>
      </p>
      <div className="mt-4 flex flex-col gap-4">
        {shortened && (
          <Notice title="Only the latest year is shown">
            A report covers up to one year. Choose earlier days to see an earlier year.
          </Notice>
        )}
        {report.source === "test" && (
          <Notice title="Views and page speed on this page are test figures">
            They were counted outside the public site and are kept apart from its figures. Enquiries
            are those in the database in use.
          </Notice>
        )}
        {(!countedSince || countedSince > period.from) && (
          <Notice title={countedSince ? `Views are counted since ${dayText(countedSince)}` : "No views have been counted yet"}>
            {countedSince
              ? "Quotations per 100 views leaves out earlier requests."
              : "Counting starts with the first visitor who opens the page of a gemstone."}
          </Notice>
        )}
      </div>

      <Figures report={report} />
      <div className="mt-12 grid gap-x-14 gap-y-12 lg:grid-cols-2">
        <MostViewed report={report} />
        <Categories report={report} />
        <States kind="quotation" title="Quotation requests by status" {...{ report, period }} />
        <States kind="contact" title="General messages by status" {...{ report, period }} />
        <Countries report={report} />
        <AnswerTimes report={report} />
      </div>
      <div className="mt-12">
        <Speed report={report} />
      </div>
    </>
  );
}

function Figures({ report }: { report: BusinessReport }) {
  const { gemViews, quotesPerHundredViews, quotesWhileCounting, won, lost, wonShare } = report;
  return (
    <section aria-labelledby="figures" className="mt-10">
      <h2 id="figures" className="text-2xl font-semibold">
        Interest and outcomes
      </h2>
      <dl className="mt-4 grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
        <Figure
          label="Gemstone page views"
          value={String(gemViews)}
          note="Openings of a page, not people"
        />
        <Figure
          label="Quotation requests"
          value={String(report.answers.quotation.received)}
          note="Received on these days"
        />
        <Figure
          label="Quotations per 100 views"
          value={rateText(quotesPerHundredViews)}
          note={`Requests: ${quotesWhileCounting}, views: ${gemViews}`}
        />
        <Figure
          label="Closed quotations won"
          value={rateText(wonShare, "%")}
          note={`${won} won, ${lost} lost`}
        />
      </dl>
      <p className="mt-3 max-w-prose text-slate">
        Won and lost are where the requests received on these days stand now. The site does not
        record what a stone was sold for, so there is no figure for revenue.
      </p>
    </section>
  );
}

function MostViewed({ report }: { report: BusinessReport }) {
  return (
    <ReportSection id="most-viewed" title="Most viewed gemstones" note="Up to ten, with the quotation requests of the same days.">
      <BarTable
        caption="Most viewed gemstones"
        columns={["Gemstone", "Views", "Requests"]}
        bars={report.topGems.map(({ id, reference, name, views, quotations }) => ({
          key: id,
          label: name,
          detail: reference,
          href: `/admin/gems/${id}`,
          value: views,
          more: [quotations],
        }))}
      />
    </ReportSection>
  );
}

function Categories({ report }: { report: BusinessReport }) {
  return (
    <ReportSection id="categories" title="Popular categories" note="How often visitors chose a category in the catalogue. Up to ten.">
      <BarTable
        caption="Popular categories"
        columns={["Category", "Views"]}
        bars={report.topCategories.map(({ id, name, views }) => ({
          key: id,
          label: name ?? "Deleted category",
          href: name ? `/admin/gems?category=${id}` : undefined,
          value: views,
        }))}
      />
    </ReportSection>
  );
}

function States({
  kind,
  title,
  report,
  period,
}: {
  kind: EnquiryKind;
  title: string;
  report: BusinessReport;
  period: Period;
}) {
  const href = (status: string) =>
    `/admin/enquiries?${new URLSearchParams({ ...(kind === "contact" && { kind }), status, ...period })}`;
  return (
    <ReportSection id={`${kind}-states`} title={title} note="Received on these days, by their status now.">
      <BarTable
        caption={title}
        columns={["Status", "Number"]}
        bars={report.states[kind].map(({ state, count }) => ({
          key: state,
          label: stateLabels[state],
          href: href(state),
          value: count,
        }))}
      />
    </ReportSection>
  );
}

function Countries({ report }: { report: BusinessReport }) {
  const { countries, otherCountries } = report;
  const bars: Bar[] = countries.map(({ name, count }) => ({ key: name, label: name, value: count }));
  return (
    <ReportSection id="countries" title="Quotation requests by country" note="As visitors stated it. General messages do not ask for a country.">
      <BarTable caption="Quotation requests by country" columns={["Country", "Number"]} bars={bars} />
      {otherCountries > 0 && <p className="mt-3 text-slate">Other countries: {otherCountries}</p>}
    </ReportSection>
  );
}

function AnswerTimes({ report }: { report: BusinessReport }) {
  const kinds = [
    ["Quotation requests", report.answers.quotation],
    ["General messages", report.answers.contact],
  ] as const;
  return (
    <ReportSection
      id="answers"
      title="Time to first answer"
      note="From the moment a request arrived to the first contact you recorded, such as Contacted or Replied."
    >
      <div className="flex flex-col gap-8">
        {kinds.map(([title, answers]) => (
          <div key={title}>
            <h3 className="text-xl font-semibold">{title}</h3>
            <p className="mt-1">
              {answers.median === null
                ? `Typical wait: ${NO_DATA}`
                : `Half were answered within ${waitText(answers.median)}, of ${answers.received - answers.unanswered} answered`}
            </p>
            <BarTable
              caption={`Time to first answer, ${title.toLowerCase()}`}
              columns={["Wait", "Number"]}
              bars={[
                { key: "day", label: "Up to 24 hours", value: answers.withinDay },
                { key: "three", label: "Over 1 and up to 3 days", value: answers.withinThreeDays },
                { key: "later", label: "Over 3 days", value: answers.later },
                { key: "none", label: "No answer recorded", value: answers.unanswered },
              ]}
            />
          </div>
        ))}
      </div>
    </ReportSection>
  );
}

const vitalLabels: Record<Vital, [name: string, meaning: string]> = {
  LCP: ["Loading (LCP)", "until the largest part of the page is on screen"],
  INP: ["Response (INP)", "until the page reacts to a tap, click or key"],
  CLS: ["Stability (CLS)", "how much the page moves while it loads"],
};

/** Few figures of several kinds, so a plain table says it best. */
function Speed({ report }: { report: BusinessReport }) {
  const rows = report.speed;
  return (
    <ReportSection
      id="speed"
      title="Page speed on phones and computers"
      note={
        <>
          {report.source === "live"
            ? "Field readings: measured in the browsers of real visitors."
            : "Test readings: measured in development or testing, not by visitors."}{" "}
          A page does well when at least 75% of the readings are good. A few readings say little, and
          not every browser reports every measure.
        </>
      }
    >
      {rows.every(({ readings }) => readings === 0) ? (
        <NoData />
      ) : (
        <table className="w-full">
          <caption className="sr-only">Page speed on phones and computers</caption>
          <thead>
            <tr className="border-b border-navy text-slate">
              {["Measure", "Good", "Readings"].map((column, index) => (
                <th
                  key={column}
                  scope="col"
                  className={`py-2 font-normal ${index ? "pl-4 text-right" : "text-left"}`}
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {rows.map(({ vital, device, counts, readings }) => (
              <tr key={`${vital}-${device}`} className="border-b border-line align-top">
                <th scope="row" className="py-3 text-left font-normal">
                  <span className="font-semibold">
                    {vitalLabels[vital][0]}, {device === "mobile" ? "phones" : "computers"}
                  </span>
                  <span className="block text-slate">{vitalLabels[vital][1]}</span>
                  {readings > 0 && (
                    <span className="block text-slate">
                      {counts.good} good, {counts["needs-improvement"]} need improvement,{" "}
                      {counts.poor} poor
                    </span>
                  )}
                </th>
                <td className="py-3 pl-4 text-right">{rateText(perHundred(counts.good, readings), "%")}</td>
                <td className="py-3 pl-4 text-right">{readings}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </ReportSection>
  );
}
