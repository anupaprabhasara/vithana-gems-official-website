import { gemHref } from "@/lib/catalogue";
import { readApprovedReport } from "@/server/reports";

const headers = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Content-Type-Options": "nosniff",
};

/** The only public way to a report. The file itself has no public address. */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/gems/[slug]/report">,
) {
  const { slug } = await params;
  try {
    const report = await readApprovedReport(slug);
    if (!report) {
      // The visitor may have had the gem's page open while it was withdrawn.
      return explain(slug, 404, "This report is not available", "It may have been withdrawn or replaced since you opened the gemstone's page.");
    }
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
    return explain(slug, 503, "The report cannot be opened at the moment", "Please try again in a few minutes.");
  }
}

/** The report opens in a tab of its own, so a refusal has to be a readable page. */
function explain(slug: string, status: number, title: string, text: string) {
  const back = gemHref(encodeURIComponent(slug));
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title} | Vithana Gems</title></head><body style="margin:0;padding:12vh 1.5rem;font:1.125rem/1.6 system-ui,sans-serif;color:#0b1d36;background:#fff"><main style="max-width:36rem;margin:auto"><h1 style="font:500 2.25rem/1.15 Georgia,serif">${title}</h1><p>${text}</p><p><a href="${back}" style="display:inline-block;padding:.625rem 0;color:inherit">Return to the gemstone</a></p></main></body></html>`;
  return new Response(html, {
    status,
    headers: { ...headers, "Content-Type": "text/html; charset=utf-8" },
  });
}
