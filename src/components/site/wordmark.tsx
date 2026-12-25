import Link from "next/link";
import { sitePages } from "@/lib/site";

/** Typographic stand-in until the owner supplies an approved logo. */
export function Wordmark() {
  return (
    <Link
      href={sitePages.home.href}
      className="inline-flex min-h-11 items-center font-serif text-lg font-semibold tracking-[0.1em] whitespace-nowrap uppercase min-[23rem]:text-2xl min-[23rem]:tracking-[0.12em] sm:text-3xl sm:tracking-[0.18em]"
    >
      Vithana Gems
    </Link>
  );
}
