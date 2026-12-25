"use client";

import Image from "next/image";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from "react";
import type { PublicPhoto } from "@/lib/gem";
import { Icon, type IconName } from "../ui/icon";
import { keepFocusInside } from "../ui/keep-focus-inside";
import { useSwipe } from "./use-swipe";

const MAX_ZOOM = 4;
/** A mouse that moved further than this was dragging, not clicking. */
const DRAG = 5;

const buttonStyles =
  "flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2 px-2 hover:text-gold aria-disabled:cursor-not-allowed aria-disabled:opacity-50";

/**
 * A photograph on the whole screen. A native modal dialog, as in `Drawer`; mount
 * it to open it. An enlarged photograph is larger than its stage, which scrolls:
 * the browser itself then pans by finger, wheel and trackpad.
 */
export function PhotoViewer({
  name,
  photo,
  position,
  preview,
  onMove,
  onClose,
}: {
  name: string;
  photo: PublicPhoto;
  /** "Photograph 2 of 5", or null when there is only one. */
  position: string | null;
  /** `sizes` of the copy on the page, shown until a larger one is here. */
  preview: string;
  onMove: (step: 1 | -1) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const picture = useRef<HTMLDivElement>(null);
  /** The spot to bring to the middle after zooming, as shares of the picture. */
  const spot = useRef({ x: 0.5, y: 0.5 });
  const drag = useRef<{ x: number; y: number; moved: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [failed, setFailed] = useState<string | null>(null);
  const ratio = photo.width && photo.height ? photo.width / photo.height : 1;
  const enlarged = zoom > 1;

  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    // Also when Next.js hides this page and keeps its state for a later visit.
    return () => element?.close();
  }, []);

  useEffect(() => {
    // Back leads to another page.
    const close = () => dialog.current?.close();
    window.addEventListener("popstate", close);
    return () => window.removeEventListener("popstate", close);
  }, []);

  useLayoutEffect(() => {
    const box = stage.current!;
    const outer = box.getBoundingClientRect();
    const inner = picture.current!.getBoundingClientRect();
    box.scrollLeft += inner.left + spot.current.x * inner.width - (outer.left + outer.width / 2);
    box.scrollTop += inner.top + spot.current.y * inner.height - (outer.top + outer.height / 2);
  }, [zoom]);

  /** Keeps the given point of the screen in view, or else the middle. */
  function zoomTo(next: number, point?: { clientX: number; clientY: number }) {
    const outer = stage.current!.getBoundingClientRect();
    const inner = picture.current!.getBoundingClientRect();
    const x = point?.clientX ?? outer.left + outer.width / 2;
    const y = point?.clientY ?? outer.top + outer.height / 2;
    spot.current = { x: (x - inner.left) / inner.width, y: (y - inner.top) / inner.height };
    setZoom(Math.min(MAX_ZOOM, Math.max(1, next)));
  }

  function move(step: 1 | -1) {
    setZoom(1);
    onMove(step);
  }
  const swipe = useSwipe((step) => !enlarged && move(step));

  function onKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    keepFocusInside(event);
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const { key } = event;
    const [x, y] =
      { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[key] ?? [];
    if (x !== undefined && y !== undefined) {
      const box = stage.current!;
      if (enlarged) box.scrollBy((x * box.clientWidth) / 5, (y * box.clientHeight) / 5);
      else if (x) move(x as 1 | -1);
    } else if (key === "+" || key === "=") zoomTo(zoom + 1);
    else if (key === "-") zoomTo(zoom - 1);
    else if (key === "0") zoomTo(1);
    else return;
    event.preventDefault();
  }

  const mouse = {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      swipe.onPointerDown(event);
      drag.current = null;
      if (event.pointerType !== "mouse" || event.button !== 0) return;
      drag.current = { x: event.clientX, y: event.clientY, moved: 0 };
      if (enlarged) event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerMove({ clientX, clientY, buttons }: PointerEvent) {
      const last = drag.current;
      if (!last || !buttons) return;
      const [x, y] = [clientX - last.x, clientY - last.y];
      if (enlarged) stage.current!.scrollBy(-x, -y);
      drag.current = { x: clientX, y: clientY, moved: last.moved + Math.abs(x) + Math.abs(y) };
    },
    onClick(event: MouseEvent) {
      if ((drag.current?.moved ?? 0) > DRAG) return;
      zoomTo(enlarged ? 1 : 2, event);
    },
  };

  return (
    <dialog
      ref={dialog}
      aria-label={`Photographs of ${name}`}
      onKeyDown={onKeyDown}
      // React may close and reopen it at once in development.
      onClose={(event) => !event.currentTarget.open && onClose()}
      className="surface-navy m-0 h-dvh max-h-none w-full max-w-none overflow-hidden"
    >
      <div className="flex h-full flex-col pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]">
        <div className="flex items-center justify-between gap-2 px-2 py-2">
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            className={buttonStyles}
          >
            <Icon name="close" />
            Close
            <span className="sr-only"> photographs</span>
          </button>
          <div role="group" aria-label="Zoom" className="flex items-center">
            <Control label="Zoom out" icon="minus" act={() => zoomTo(zoom - 1)} off={!enlarged} />
            <span aria-live="polite" className="min-w-12 text-center tabular-nums">
              {zoom * 100}%
            </span>
            <Control label="Zoom in" icon="plus" act={() => zoomTo(zoom + 1)} off={zoom === MAX_ZOOM} />
          </div>
        </div>
        <div
          ref={stage}
          {...swipe}
          {...mouse}
          className={`[container-type:size] flex min-h-0 flex-1 overscroll-contain ${
            enlarged
              ? "cursor-grab overflow-auto active:cursor-grabbing"
              : "touch-pan-y touch-pinch-zoom cursor-zoom-in overflow-hidden"
          }`}
        >
          {/* Fitted to the stage, then enlarged. Automatic margins centre it. */}
          <div
            ref={picture}
            className="relative m-auto flex-none"
            style={{
              width: `calc(min(100cqw, 100cqh * ${ratio}) * ${zoom})`,
              aspectRatio: ratio,
            }}
          >
            {failed === photo.url ? (
              <p className="absolute inset-0 flex items-center justify-center p-4 text-center">
                Photograph could not be loaded
              </p>
            ) : (
              <div key={photo.url}>
                <Image {...layer} src={photo.url} alt="" sizes={preview} />
                <Image
                  {...layer}
                  src={photo.url}
                  alt={photo.alt}
                  sizes="100vw"
                  onError={() => setFailed(photo.url)}
                />
                {/* The full photograph, only for those who look closer. If it
                    cannot be loaded, the smaller copy stays. */}
                {enlarged && <FullSize key="full" url={photo.url} />}
              </div>
            )}
          </div>
        </div>
        <div className="flex min-h-15 items-center justify-center gap-4 px-2 py-2">
          {position && (
            <>
              <Control label="Previous photograph" icon="previous" act={() => move(-1)} />
              <p aria-live="polite" className="tabular-nums">
                {position}
              </p>
              <Control label="Next photograph" icon="next" act={() => move(1)} />
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}

/** Not `disabled`, which would drop the focus of whoever just pressed it. */
function Control({
  label,
  icon,
  act,
  off = false,
}: {
  label: string;
  icon: IconName;
  act: () => void;
  off?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-disabled={off}
      onClick={() => !off && act()}
      className={buttonStyles}
    >
      <Icon name={icon} />
    </button>
  );
}

const layer = {
  fill: true,
  loading: "eager",
  draggable: false,
  className: "object-contain select-none",
} as const;

function FullSize({ url }: { url: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return <Image {...layer} src={url} alt="" unoptimized onError={() => setFailed(true)} />;
}
