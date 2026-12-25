"use client";

import { useState, type ReactNode } from "react";
import { buttonStyles } from "../../ui/button";

/** A list whose entries can be added, removed and put in order. */
export function ItemList<T>({
  title,
  noun,
  items,
  max,
  error,
  add,
  onChange,
  children,
}: {
  title: string;
  /** What one entry is called, such as "question". */
  noun: string;
  items: readonly T[];
  max: number;
  error?: string;
  /** A button for each kind of new entry. */
  add: { label: string; blank: T }[];
  onChange: (items: T[]) => void;
  children: (item: T, index: number, set: (item: T) => void) => ReactNode;
}) {
  // Entries have no identity of their own, so each gets a number while it is
  // on the screen. The focus then follows an entry that moves.
  const [given, setGiven] = useState<number[]>([]);
  const ids = given.length === items.length ? given : items.map((_, index) => index);
  const [message, setMessage] = useState("");

  function change(next: T[], nextIds: number[], text: string) {
    setGiven(nextIds);
    setMessage(text);
    onChange(next);
  }
  function move(from: number, to: number) {
    if (to < 0 || to >= items.length) return;
    const shift = <V,>(list: readonly V[]) => {
      const copy = [...list];
      copy.splice(to, 0, ...copy.splice(from, 1));
      return copy;
    };
    change(shift(items), shift(ids), `The ${noun} is now number ${to + 1} of ${items.length}.`);
  }
  const without = <V,>(list: readonly V[], index: number) => list.filter((_, at) => at !== index);

  return (
    <fieldset className="min-w-0 border-t border-line pt-4">
      <legend className="float-left mb-3 w-full text-xl font-semibold">{title}</legend>
      <div className="clear-both flex flex-col gap-5">
        <p role="status" className="sr-only">
          {message}
        </p>
        {error && <p className="font-semibold text-danger">{error}</p>}
        {items.length > 0 && (
          <ol aria-label={title} className="flex flex-col gap-6">
            {items.map((item, index) => {
              const name = `${noun} ${index + 1}`;
              return (
                <li key={ids[index]} className="flex flex-col gap-4 border-l-2 border-line pl-4">
                  {children(item, index, (next) =>
                    onChange(items.map((old, at) => (at === index ? next : old))),
                  )}
                  <div className="flex flex-wrap gap-2">
                    {([["Up", index - 1], ["Down", index + 1]] as const).map(([label, to]) => (
                      <button
                        key={label}
                        type="button"
                        // Stays focusable at the ends, so keyboard users keep their place.
                        aria-disabled={to < 0 || to >= items.length}
                        onClick={() => move(index, to)}
                        className={`${buttonStyles.secondary} px-4 aria-disabled:opacity-60`}
                      >
                        {label}
                        <span className="sr-only">: move {name}</span>
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        change(without(items, index), without(ids, index), `The ${noun} was removed.`)
                      }
                      className={`${buttonStyles.secondary} px-4`}
                    >
                      Remove<span className="sr-only"> {name}</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
        {items.length < max && (
          <div className="flex flex-wrap gap-2">
            {add.map(({ label, blank }) => (
              <button
                key={label}
                type="button"
                onClick={() =>
                  change([...items, blank], [...ids, Math.max(-1, ...ids) + 1], `${label}: added.`)
                }
                className={buttonStyles.secondary}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>
    </fieldset>
  );
}
