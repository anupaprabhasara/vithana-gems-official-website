import { isReference } from "@/lib/gem";
import { savedLimits } from "@/lib/saved";
import { findGemsByReference } from "@/server/gems";

const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };

/** Current public details of the stones in a visitor's list: ?references=VG-001,VG-002 */
export async function GET(request: Request) {
  const asked = new URL(request.url).searchParams.get("references") ?? "";
  const references = [...new Set(asked.split(","))];
  if (references.length > savedLimits.wishlist || !references.every(isReference)) {
    return Response.json({ error: `Name up to ${savedLimits.wishlist} gemstone IDs.` }, { status: 400, headers });
  }
  try {
    return Response.json({ gems: await findGemsByReference(references) }, { headers });
  } catch (error) {
    console.error("Saved gemstones could not be read.", error);
    return Response.json({ error: "Please try again." }, { status: 503, headers });
  }
}
