import Link from "next/link";
import { sitePages } from "@/lib/site";
import { LogoDrawing } from "./logo-drawing";

/** The name as a drawing that leads home. The words are there for screen readers. */
export function Logo() {
  return (
    <Link href={sitePages.home.href} className="relative inline-flex min-h-11 items-center">
      <span className="sr-only">Vithana Gems</span>
      <LogoDrawing />
    </Link>
  );
}
