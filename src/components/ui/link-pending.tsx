"use client";

import { useLinkStatus } from "next/link";

/**
 * Inside a link, says that its page is on the way. It draws nothing: the link
 * shows it with `has-data-pending:`, so nothing moves.
 */
export function LinkPending() {
  return useLinkStatus().pending ? <span hidden data-pending /> : null;
}
