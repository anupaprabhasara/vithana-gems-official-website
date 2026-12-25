"use client";

import { useEffect } from "react";

const QUESTION = "You have changes that are not saved. Leave without saving them?";

/** Asks before a link, the Back button, a reload or closing the tab loses work. */
export function useUnsavedWarning(unsaved: boolean) {
  useEffect(() => {
    if (!unsaved) return;
    const onClose = (event: BeforeUnloadEvent) => event.preventDefault();
    // Runs before the router sees the click, so it covers every link.
    const onClick = (event: MouseEvent) => {
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element && event.target.closest("a[href]");
      if (!(link instanceof HTMLAnchorElement) || link.target || link.download) return;
      // Other sites cause a full page load, which `onClose` handles.
      if (link.origin !== location.origin) return;
      // A link within the page loses nothing.
      if (link.pathname === location.pathname && link.hash) return;
      if (window.confirm(QUESTION)) return;
      event.preventDefault();
      event.stopPropagation();
    };
    // Back and Forward can be stopped only in browsers with this interface.
    const history = "navigation" in window ? window.navigation : null;
    const onNavigate = (event: NavigateEvent) => {
      if (event.navigationType !== "traverse" || !event.cancelable || event.hashChange) return;
      if (!window.confirm(QUESTION)) event.preventDefault();
    };
    window.addEventListener("beforeunload", onClose);
    document.addEventListener("click", onClick, true);
    history?.addEventListener("navigate", onNavigate);
    return () => {
      window.removeEventListener("beforeunload", onClose);
      document.removeEventListener("click", onClick, true);
      history?.removeEventListener("navigate", onNavigate);
    };
  }, [unsaved]);
}
