"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Icon, type IconName } from "./icon";

/** Matches Tailwind's lg breakpoint, where everything in a drawer has its own place. */
const WIDE = "(min-width: 64rem)";

/**
 * A panel for small screens, opened by a button. A native modal dialog: the
 * browser makes the page behind it inert, closes it on Escape and keeps it above
 * everything else. The scroll lock is in globals.css. Following a link or
 * sending a form inside also closes it.
 */
export function Drawer({
  label,
  icon,
  trigger,
  triggerClassName,
  surface,
  children,
}: {
  label: string;
  icon: IconName;
  trigger: ReactNode;
  triggerClassName: string;
  surface: "surface-navy" | "surface-white";
  children: ReactNode;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();

  useEffect(() => {
    // Rotating a tablet can reveal the wide layout; Back changes the page.
    const wide = window.matchMedia(WIDE);
    const closeWhenWide = () => wide.matches && close();
    wide.addEventListener("change", closeWhenWide);
    window.addEventListener("popstate", close);
    return () => {
      wide.removeEventListener("change", closeWhenWide);
      window.removeEventListener("popstate", close);
    };
  }, []);

  // Next.js may hide this page and keep its state for a later visit.
  useLayoutEffect(() => {
    const element = dialog.current;
    return () => element?.close();
  }, []);

  /**
   * Moves through every control in turn. Left alone, Tab would leave the dialog
   * for the browser's own controls, and Safari would skip the links.
   */
  function keepFocusInside(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key !== "Tab") return;
    event.preventDefault();
    const controls = [
      ...event.currentTarget.querySelectorAll<HTMLElement>("a[href], button, input, summary"),
      // Leaves out hidden inputs and whatever a closed section holds.
    ].filter((item) => item.checkVisibility());
    const current = controls.findIndex((item) => item === document.activeElement);
    const next = event.shiftKey
      ? current <= 0 ? controls.length - 1 : current - 1
      : (current + 1) % controls.length;
    controls[next].focus();
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
        className={triggerClassName}
      >
        <Icon name={icon} />
        {trigger}
      </button>
      <dialog
        ref={dialog}
        aria-label={label}
        onKeyDown={keepFocusInside}
        onClose={(event) => {
          // What was typed or ticked but not sent has no effect.
          event.currentTarget.querySelector("form")?.reset();
          // Safari does not focus a clicked button, so it cannot restore it.
          button.current?.focus({ preventScroll: true });
        }}
        // Only the backdrop reports the dialog itself as the target. A link
        // may lead to the page behind, so it closes the drawer as well.
        onClick={(event) => {
          const target = event.target as Element;
          if (target === event.currentTarget || target.closest("a[href]")) close();
        }}
        onSubmit={close}
        className={`${surface} m-0 h-dvh max-h-none w-full max-w-md overflow-y-auto overscroll-contain backdrop:bg-black/60`}
      >
        <div className="flex min-h-full flex-col gap-6 pt-3 pr-5 pb-[max(2rem,env(safe-area-inset-bottom))] pl-[max(1.25rem,env(safe-area-inset-left))]">
          <button
            type="button"
            onClick={close}
            className={`-ml-1 flex min-h-11 cursor-pointer items-center gap-2 self-start px-1 ${surface === "surface-navy" ? "hover:text-gold" : "hover:underline"}`}
          >
            <Icon name="close" />
            Close {label.toLowerCase()}
          </button>
          {children}
        </div>
      </dialog>
    </>
  );
}
