import "server-only";
import { canRequestQuote, type PublicGem, type PublicPhoto } from "@/lib/gem";
import type { StoreSettings } from "@/lib/settings";
import type { AssetRecord } from "./models/asset";
import type { CategoryRecord } from "./models/category";
import type { GemRecord } from "./models/gem";

export type GemRelations = {
  category: CategoryRecord | null;
  /** Every asset the gem refers to, in any order. */
  assets: AssetRecord[];
};

/**
 * The only way gem data leaves the server. Fields are listed one by one, so a
 * new private field cannot leak. Returns null for anything unpublished.
 *
 * Claims that favour the sale (origin, natural, untreated) need recorded
 * evidence. Disclosures that protect the buyer (treated, synthetic) are shown
 * with or without it.
 */
export function toPublicGem(
  gem: GemRecord,
  { category, assets }: GemRelations,
  settings: Pick<StoreSettings, "soldPriceDisplay">,
): PublicGem | null {
  if (gem.publication !== "published") return null;

  const approved = new Map(
    assets
      .filter((asset) => asset.state === "approved")
      .map((asset) => [String(asset._id), asset]),
  );
  const photo = (id: unknown): PublicPhoto | null => {
    const asset = approved.get(String(id));
    if (asset?.kind !== "photo" || !asset.publicKey) return null;
    const { publicKey, width, height } = asset;
    return { url: `/photos/${publicKey}.jpg`, alt: asset.alt ?? gem.name, width, height };
  };

  const showTreatment =
    gem.treatmentEvidence !== null ||
    (gem.treatment !== null && gem.treatment !== "none");
  const showClassification =
    gem.classificationEvidence !== null || gem.classification === "synthetic";
  const hasReport =
    approved.get(String(gem.reportAsset))?.kind === "certificate";
  const hidePrice =
    gem.stock === "sold" && settings.soldPriceDisplay === "hide";

  return {
    reference: gem.reference,
    slug: gem.slug,
    name: gem.name,
    description: gem.description,
    category: category && { name: category.name, slug: category.slug },
    type: gem.type,
    caratMilli: gem.caratMilli,
    lengthMicron: gem.lengthMicron,
    widthMicron: gem.widthMicron,
    depthMicron: gem.depthMicron,
    colour: gem.colour,
    shape: gem.shape,
    cut: gem.cut,
    clarity: gem.clarity,
    transparency: gem.transparency,
    origin: gem.originEvidence ? gem.origin : null,
    treatment: showTreatment ? gem.treatment : null,
    treatmentNote: showTreatment ? gem.treatmentNote : null,
    classification: showClassification ? gem.classification : null,
    report:
      hasReport && gem.lab && gem.reportNumber
        ? { lab: gem.lab, number: gem.reportNumber }
        : null,
    cover: photo(gem.cover),
    gallery: gem.gallery.map(photo).filter((item) => item !== null),
    featured: gem.featured,
    stock: gem.stock,
    quotable: canRequestQuote(gem),
    prices:
      hidePrice || gem.priceUsdMinor === null || gem.priceLkrMinor === null
        ? null
        : { USD: gem.priceUsdMinor, LKR: gem.priceLkrMinor },
    publishedAt: gem.publishedAt?.toISOString() ?? null,
  };
}
