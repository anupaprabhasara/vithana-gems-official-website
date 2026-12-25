import "server-only";
import { slugSchema } from "@/lib/gem-input";
import { connectDatabase } from "./database";
import { mediaStorage } from "./media/storage";
import { Asset } from "./models/asset";
import { Gem } from "./models/gem";

/**
 * The approved visitor copy of a listing's report. Publication and approval
 * are read again for every request, so withdrawing either takes effect at once.
 */
export async function readApprovedReport(
  slug: string,
): Promise<{ body: Buffer; reference: string } | null> {
  if (!slugSchema.safeParse(slug).success) return null;
  await connectDatabase();
  const gem = await Gem.findOne({ slug, publication: "published" }).lean();
  // The same conditions as the report line in `toPublicGem`.
  if (!gem?.reportAsset || !gem.lab || !gem.reportNumber) return null;
  const report = await Asset.findOne({
    _id: gem.reportAsset,
    kind: "certificate",
    state: "approved",
  }).lean();
  // Never the original, which may show personal details.
  if (!report?.cleanKey) return null;
  const body = await (await mediaStorage()).read(report.cleanKey);
  return body && { body, reference: gem.reference };
}
