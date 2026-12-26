"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { PublicPhoto } from "@/lib/gem";
import { Icon } from "../ui/icon";
import { GalleryFrame } from "./gallery-frame";
import { PhotoViewer } from "./photo-viewer";
import { useSwipe } from "./use-swipe";

const LARGE = "(min-width: 80rem) 36rem, (min-width: 64rem) 45vw, calc(100vw - 2.5rem)";
const SMALL = "5rem";

/**
 * One large photograph, starting with the cover, and a small one for each in the
 * owner's order. Arrow keys and swipes lead on; a click opens the full screen.
 */
export function GemGallery({
  name,
  cover,
  photos,
}: {
  name: string;
  cover: PublicPhoto | null;
  photos: PublicPhoto[];
}) {
  const [chosen, setChosen] = useState<string | null>(null);
  const [viewing, setViewing] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const place = (url: string | null | undefined) => photos.findIndex((photo) => photo.url === url);
  // A photograph may be withdrawn while the page is open.
  const index = Math.max(0, place(chosen) === -1 ? place(cover?.url) : place(chosen));
  const count = photos.length;
  const several = count > 1;

  const show = (next: number) => setChosen(photos[(next + count) % count].url);
  const swipe = useSwipe((step) => several && show(index + step));

  useEffect(() => {
    // Moves the strip only. `scrollIntoView` could move the page as well.
    const list = strip.current;
    const item = list?.children[index] as HTMLElement | undefined;
    if (!list || !item) return;
    const left = item.offsetLeft - list.offsetLeft;
    if (left < list.scrollLeft) list.scrollLeft = left;
    const right = left + item.offsetWidth - list.clientWidth;
    if (right > list.scrollLeft) list.scrollLeft = right;
  }, [index]);

  function onKeyDown(event: KeyboardEvent) {
    if (!several || event.altKey || event.ctrlKey || event.metaKey) return;
    const next = {
      ArrowLeft: index - 1,
      ArrowRight: index + 1,
      Home: 0,
      End: count - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    show(next);
    if (strip.current?.contains(event.target as Node)) {
      const item = strip.current.children[(next + count) % count] as HTMLElement;
      item.focus({ preventScroll: true });
    }
  }

  if (count === 0) return <GalleryFrame photo={null} sizes={LARGE} />;
  return (
    <section
      aria-label="Photographs"
      // A phone held sideways is wider than the stone could be seen whole.
      className="min-w-0 max-lg:max-w-[max(20rem,80svh)]"
    >
      {/* The viewer is outside, so its keys and swipes do not count twice. */}
      <div onKeyDown={onKeyDown}>
        <div className="relative touch-pan-y touch-pinch-zoom" {...swipe}>
          <GalleryFrame
            photo={photos[index]}
            sizes={LARGE}
            eager
            preview={several ? SMALL : undefined}
          />
          <button
            ref={opener}
            type="button"
            aria-haspopup="dialog"
            aria-label={several ? `Enlarge photograph ${index + 1} of ${count}` : "Enlarge photograph"}
            onClick={() => setViewing(true)}
            className="absolute inset-0 flex cursor-zoom-in items-end justify-end"
          >
            <span className="surface-navy flex size-11 items-center justify-center">
              <Icon name="plus" />
            </span>
          </button>
        </div>
        {several && (
          <>
            <div className="mt-1 flex items-center justify-between">
              <p aria-live="polite" className="text-slate tabular-nums">
                Photograph {index + 1} of {count}
              </p>
              <div className="-mr-3 flex">
                {([["previous", -1], ["next", 1]] as const).map(([way, step]) => (
                  <button
                    key={way}
                    type="button"
                    aria-label={`${way === "next" ? "Next" : "Previous"} photograph`}
                    onClick={() => show(index + step)}
                    className="flex size-11 cursor-pointer items-center justify-center hover:bg-mist"
                  >
                    <Icon name={way} />
                  </button>
                ))}
              </div>
            </div>
            {/* One tab stop, however many photographs there are. */}
            <div
              ref={strip}
              role="toolbar"
              aria-label="All photographs"
              className="-mx-1.5 flex gap-3 overflow-x-auto p-1.5"
            >
              {photos.map((photo, number) => (
                <button
                  key={photo.url}
                  type="button"
                  aria-label={`Show photograph ${number + 1} of ${count}`}
                  aria-pressed={number === index}
                  tabIndex={number === index ? 0 : -1}
                  onClick={() => show(number)}
                  className="w-20 flex-none cursor-pointer border-b-2 border-transparent pb-1 hover:border-line aria-pressed:border-gold"
                >
                  <GalleryFrame photo={photo} sizes={SMALL} />
                </button>
              ))}
            </div>
          </>
        )}
      </div>
      {viewing && (
        <PhotoViewer
          name={name}
          photo={photos[index]}
          position={several ? `Photograph ${index + 1} of ${count}` : null}
          preview={LARGE}
          onMove={(step) => several && show(index + step)}
          onClose={() => {
            setViewing(false);
            // Safari does not focus a clicked button, so it cannot restore it.
            opener.current?.focus({ preventScroll: true });
          }}
        />
      )}
    </section>
  );
}
