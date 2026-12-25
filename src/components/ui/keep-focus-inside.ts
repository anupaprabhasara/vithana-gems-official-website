import type { KeyboardEvent } from "react";

/**
 * Moves through every control of a dialog in turn. Left alone, Tab would leave
 * it for the browser's own controls, and Safari would skip the links.
 */
export function keepFocusInside(event: KeyboardEvent<HTMLDialogElement>) {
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
