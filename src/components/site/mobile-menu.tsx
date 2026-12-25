"use client";

import { useEffect, useLayoutEffect, useRef, type KeyboardEvent } from "react";
import {
  headerPages,
  linkable,
  savedPages,
  type SiteNavigation,
  type SitePage,
} from "@/lib/site";
import { CurrencySelector } from "../currency";
import { Icon } from "../ui/icon";
import { NavLink } from "./nav-link";
import { SearchForm } from "./search-form";

const menuPages: SitePage[] = [
  "home",
  ...headerPages,
  ...savedPages,
  "faq",
  "testimonials",
];

/** Matches Tailwind's lg breakpoint, where the full navigation takes over. */
const WIDE = "(min-width: 64rem)";

/**
 * A native modal dialog: the browser makes the page behind it inert, closes it
 * on Escape and keeps it above everything else. The scroll lock is in
 * globals.css.
 */
export function MobileMenu({ navigation }: { navigation: SiteNavigation }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();

  useEffect(() => {
    // Rotating a tablet can reveal the full navigation; Back changes the page.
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
      ...event.currentTarget.querySelectorAll<HTMLElement>(
        "a[href], button, input",
      ),
    ];
    const current = controls.findIndex((item) => item === document.activeElement);
    const next = event.shiftKey
      ? current <= 0 ? controls.length - 1 : current - 1
      : (current + 1) % controls.length;
    controls[next].focus();
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
        className="flex min-h-11 min-w-11 cursor-pointer items-center gap-2 hover:text-gold"
      >
        <Icon name="menu" />
        <span className="sr-only sm:not-sr-only">Menu</span>
      </button>
      <dialog
        ref={dialog}
        aria-label="Menu"
        onKeyDown={keepFocusInside}
        // Safari does not focus a clicked button, so it cannot restore it.
        onClose={() => trigger.current?.focus({ preventScroll: true })}
        // Only the backdrop reports the dialog itself as the target.
        onClick={(event) => event.target === event.currentTarget && close()}
        className="surface-navy m-0 h-dvh max-h-none w-full max-w-md overflow-y-auto overscroll-contain backdrop:bg-black/60"
      >
        <div className="flex min-h-full flex-col gap-6 pt-3 pr-5 pb-[max(2rem,env(safe-area-inset-bottom))] pl-[max(1.25rem,env(safe-area-inset-left))]">
          <button
            type="button"
            onClick={close}
            className="-ml-1 flex min-h-11 cursor-pointer items-center gap-2 self-start px-1 hover:text-gold"
          >
            <Icon name="close" />
            Close menu
          </button>
          {navigation.search && <SearchForm onSubmit={close} />}
          {navigation.currency && <CurrencySelector />}
          <nav aria-label="Menu">
            <ul>
              {linkable(menuPages, navigation).map(({ href, label }) => (
                <li key={href} className="border-b border-white/20">
                  <NavLink
                    href={href}
                    onClick={close}
                    className="flex min-h-13 items-center font-serif text-2xl hover:text-gold aria-[current]:text-gold"
                  >
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </dialog>
    </>
  );
}
