import type { Metadata } from "next";
import Link from "next/link";
import { MessagePage } from "@/components/message-page";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <MessagePage title="Page not found">
      <p>The page may have moved, or the address may be incorrect.</p>
      <Link href="/" className="text-gold underline underline-offset-4">
        Return to the home page
      </Link>
    </MessagePage>
  );
}
