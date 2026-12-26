import "server-only";
import { formatMeasure } from "@/lib/gem";
import { moneyText } from "@/lib/money";
import type { Cells } from "@/lib/transfer";
import type { GemRecord } from "../models/gem";

/** A stone, or the plan for one. */
export type GemLike = Omit<GemRecord, "_id" | "createdAt" | "updatedAt">;

/** Private evidence, notes and storage names have no column, so they stay here. */
export function toCells(gem: GemLike, slugs: ReadonlyMap<string, string>): Cells {
  const measure = (units: number | null) => (units === null ? "" : formatMeasure(units));
  const money = (minor: number | null) => (minor === null ? "" : moneyText(minor));
  const id = (value: unknown) => (value ? String(value) : "");
  return {
    gem_id: gem.reference,
    category: slugs.get(String(gem.category)) ?? "",
    name: gem.name,
    gem_type: gem.type ?? "",
    weight_ct: measure(gem.caratMilli),
    length_mm: measure(gem.lengthMicron),
    width_mm: measure(gem.widthMicron),
    depth_mm: measure(gem.depthMicron),
    colour: gem.colour ?? "",
    shape: gem.shape ?? "",
    cut: gem.cut ?? "",
    clarity: gem.clarity ?? "",
    transparency: gem.transparency ?? "",
    origin: gem.origin ?? "",
    treatment: gem.treatment ?? "",
    treatment_details: gem.treatmentNote ?? "",
    natural_or_synthetic: gem.classification ?? "",
    laboratory: gem.lab ?? "",
    report_number: gem.reportNumber ?? "",
    price_usd: money(gem.priceUsdMinor),
    price_lkr: money(gem.priceLkrMinor),
    stock: gem.stock,
    description: gem.description ?? "",
    featured: gem.featured ? "yes" : "no",
    photo_ids: gem.gallery.map(String).join(" "),
    cover_photo_id: id(gem.cover),
    report_id: id(gem.reportAsset),
    listing: gem.publication,
    revision: String(gem.revision),
  };
}
