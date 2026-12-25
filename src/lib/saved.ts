import { isReference } from "./gem";

/** The two lists that a visitor keeps in their own browser. */
export const savedLists = ["wishlist", "compare"] as const;
export type SavedList = (typeof savedLists)[number];

export const savedLimits: Record<SavedList, number> = { wishlist: 60, compare: 4 };

/** Raise this when the stored form changes. Any other version counts as empty. */
const VERSION = 1;

export const savedKey = (list: SavedList) => `vithana-${list}`;

/**
 * Reads a stored list. It holds stone IDs only, because prices and details would
 * go out of date. Whatever is damaged is dropped, and the rest is kept.
 */
export function parseSaved(list: SavedList, text: string | null): string[] {
  try {
    const { version, references } = JSON.parse(text ?? "null");
    if (version !== VERSION || !Array.isArray(references)) return [];
    return [...new Set(references.filter(isReference))].slice(0, savedLimits[list]);
  } catch {
    return [];
  }
}

export const formatSaved = (references: readonly string[]) =>
  JSON.stringify({ version: VERSION, references });

/** The list with one more stone at the given place, or null when it is full. */
export function withReference(
  list: SavedList,
  references: readonly string[],
  reference: string,
  place = references.length,
): string[] | null {
  if (references.includes(reference)) return [...references];
  if (references.length >= savedLimits[list]) return null;
  return references.toSpliced(place, 0, reference);
}
