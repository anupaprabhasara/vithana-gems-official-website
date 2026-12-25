import type { Metadata } from "next";
import Link from "next/link";
import { MessagePage } from "@/components/message-page";
import { SiteShell } from "@/components/site/site-shell";
import { textLinkStyles } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <SiteShell>
      <MessagePage title="Page not found">
        <p>The page may have moved, or the address may be incorrect.</p>
        <Link href="/" className={textLinkStyles}>
          Return to the home page
        </Link>
      </MessagePage>
    </SiteShell>
  );
}
