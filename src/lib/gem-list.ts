import { z } from "zod";
import "./zod-in-browser";
import { publicationStates, stockStates } from "./gem";
import { objectIdSchema } from "./gem-input";

/** Words to look for. The database refuses a pattern with control characters. */
export const searchSchema = z
  .string()
  .transform((text) => text.replace(/\p{Cc}+/gu, " ").trim())
  .pipe(z.string().max(80));

/** What the administrator's list and its export are narrowed to. */
export const gemListSchema = z.strictObject({
  search: searchSchema,
  /** "current" is everything except the archive. */
  publication: z.enum(["current", ...publicationStates]),
  stock: z.enum(["any", ...stockStates]),
  category: objectIdSchema.nullable(),
  page: z.int().min(1).max(10_000),
});
export type GemListQuery = z.input<typeof gemListSchema>;

/** Anything unexpected in the address falls back to showing everything. */
export function readGemListQuery(
  query: Record<string, string | string[] | undefined>,
): GemListQuery {
  const text = (key: string) => (typeof query[key] === "string" ? query[key].trim() : "");
  return {
    search: text("q").slice(0, 80),
    publication: publicationStates.find((state) => state === text("listing")) ?? "current",
    stock: stockStates.find((state) => state === text("stock")) ?? "any",
    category: objectIdSchema.safeParse(text("category")).data ?? null,
    page: Math.min(Math.max(Math.trunc(Number(text("page"))) || 1, 1), 10_000),
  };
}

/** The other way round: "?stock=sold&page=2", or nothing. */
export function gemListParams(query: GemListQuery, page: number): string {
  const parts = new URLSearchParams();
  if (query.search) parts.set("q", query.search);
  if (query.publication !== "current") parts.set("listing", query.publication);
  if (query.stock !== "any") parts.set("stock", query.stock);
  if (query.category) parts.set("category", query.category);
  if (page > 1) parts.set("page", String(page));
  return parts.size ? `?${parts}` : "";
}
