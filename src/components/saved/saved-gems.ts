"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { PublicGem } from "@/lib/gem";
import {
  formatSaved,
  parseSaved,
  savedKey,
  withReference,
  type SavedList,
} from "@/lib/saved";

/** Lists that this browser refused to store. They last until the page is reloaded. */
const memory = new Map<SavedList, string>();
const listeners = new Set<() => void>();
/** The same text gives the same list, so React sees no change where there is none. */
const parsed = new Map<SavedList, { text: string | null; references: string[] }>();

function current(list: SavedList): string[] {
  const text = memory.get(list) ?? stored(list);
  const known = parsed.get(list);
  if (known?.text === text) return known.references;
  const references = parseSaved(list, text);
  parsed.set(list, { text, references });
  return references;
}

function stored(list: SavedList): string | null {
  try {
    return window.localStorage.getItem(savedKey(list));
  } catch {
    return null;
  }
}

function store(list: SavedList, references: string[]) {
  const text = formatSaved(references);
  try {
    window.localStorage.setItem(savedKey(list), text);
    memory.delete(list);
  } catch {
    memory.set(list, text);
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab changed a list, or Back brought a page that missed such a change.
  window.addEventListener("storage", listener);
  window.addEventListener("pageshow", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
    window.removeEventListener("pageshow", listener);
  };
}

/** The stone IDs in a list, or null while the page has not yet read the browser. */
export const useSaved = (list: SavedList): readonly string[] | null =>
  useSyncExternalStore(
    subscribe,
    () => current(list),
    () => null,
  );

/** True once this browser has refused to keep a list. */
export const useOnlyInMemory = () =>
  useSyncExternalStore(
    subscribe,
    () => memory.size > 0,
    () => false,
  );

// Each change starts from what is stored now, which another tab may have changed.

/** Does nothing when the list is full. */
export function addSaved(list: SavedList, reference: string, place?: number) {
  const next = withReference(list, current(list), reference, place);
  if (next) store(list, next);
}

export const removeSaved = (list: SavedList, reference: string) =>
  store(list, current(list).filter((item) => item !== reference));

export const clearSaved = (list: SavedList) => store(list, []);

const TIMEOUT = 20_000;

/**
 * What visitors may see of these stones now. Null stands for a stone that is not
 * listed, and a stone is missing while its details are on their way.
 */
export function useCurrentGems(references: readonly string[] | null) {
  const [gems, setGems] = useState<ReadonlyMap<string, PublicGem | null>>(new Map());
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const wanted = references?.join(",") ?? "";

  useEffect(() => {
    if (!wanted) return;
    let latest = true;
    load(wanted).then(
      (found) => {
        if (!latest) return;
        setGems((known) => new Map([...known, ...found]));
        setFailed(false);
      },
      () => latest && setFailed(true),
    );
    return () => {
      latest = false;
    };
  }, [wanted, attempt]);

  return { gems, failed, retry: () => setAttempt((count) => count + 1) };
}

async function load(wanted: string): Promise<Map<string, PublicGem | null>> {
  const response = await fetch(`/api/gems?${new URLSearchParams({ references: wanted })}`, {
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!response.ok) throw new Error(`Answered with ${response.status}`);
  const { gems } = (await response.json()) as { gems: PublicGem[] };
  const listed = new Map(gems.map((gem) => [gem.reference, gem]));
  return new Map(wanted.split(",").map((item) => [item, listed.get(item) ?? null]));
}
