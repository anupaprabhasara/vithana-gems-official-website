import { readApprovedReport } from "@/server/reports";

/** The only public way to a report. The file itself has no public address. */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/gems/[slug]/report">,
) {
  const headers = {
    "Cache-Control": "private, no-store",
    "X-Robots-Tag": "noindex, nofollow",
    "X-Content-Type-Options": "nosniff",
  };
  const { slug } = await params;
  try {
    const report = await readApprovedReport(slug);
    if (!report) return new Response("Report not found", { status: 404, headers });
    // A stream, because Vercel limits the size of a whole answer.
    return new Response(new Blob([new Uint8Array(report.body)]).stream(), {
      headers: {
        ...headers,
        "Content-Type": "image/jpeg",
        "Content-Disposition": `inline; filename="${report.reference}-report.jpg"`,
      },
    });
  } catch (error) {
    console.error("A report could not be read.", error);
    return new Response("Report unavailable", { status: 503, headers });
  }
}
