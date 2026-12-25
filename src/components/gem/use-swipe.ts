"use client";

import { useRef, type PointerEvent } from "react";

const DISTANCE = 40;

/**
 * Calls `move` with 1 or -1 after a sideways swipe of one finger. The element
 * needs `touch-action: pan-y pinch-zoom`; the browser then keeps scrolling and
 * pinching to itself and cancels the pointer when it uses one.
 */
export function useSwipe(move: (step: 1 | -1) => void) {
  const start = useRef<{ x: number; y: number } | null>(null);
  return {
    onPointerDown(event: PointerEvent) {
      // A page enlarged by pinching is moved about by the same gesture.
      const enlarged = (window.visualViewport?.scale ?? 1) > 1.01;
      const usable = event.pointerType === "touch" && event.isPrimary && !enlarged;
      start.current = usable ? { x: event.clientX, y: event.clientY } : null;
    },
    onPointerUp(event: PointerEvent) {
      if (!start.current || !event.isPrimary) return;
      const x = event.clientX - start.current.x;
      const y = event.clientY - start.current.y;
      start.current = null;
      if (Math.abs(x) >= DISTANCE && Math.abs(x) > Math.abs(y)) move(x < 0 ? 1 : -1);
    },
    onPointerCancel() {
      start.current = null;
    },
  };
}
