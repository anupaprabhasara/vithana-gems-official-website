import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { adminSections } from "@/lib/admin";
import { countInbox } from "@/server/admin/inbox";
import { logFailure } from "@/server/log";
import { NavLink } from "../site/nav-link";
import { NewEnquiries } from "./enquiries/new-enquiries";
import { SignOutButton } from "./sign-out-button";

/** Everything around a signed-in admin page. It is not an access check. */
export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <>
      <a
        href="#main"
        className="surface-white sr-only z-10 focus:not-sr-only focus:absolute focus:m-3 focus:p-3"
      >
        Skip to main content
      </a>
      <header className="surface-navy border-b border-gold/60">
        <div className="shell flex flex-wrap items-center justify-between gap-x-3 py-3">
          <p className="font-serif text-lg font-semibold min-[23rem]:text-xl sm:text-2xl">
            Vithana Gems <span className="text-gold">Admin</span>
          </p>
          <div className="flex items-center gap-4 sm:gap-5">
            <Link
              href="/"
              className="inline-flex min-h-11 items-center hover:text-gold"
            >
              View site
            </Link>
            <SignOutButton className="min-h-11 cursor-pointer hover:text-gold disabled:cursor-not-allowed disabled:opacity-60" />
          </div>
        </div>
        <nav aria-label="Admin" className="border-t border-white/20">
          <ul className="shell flex flex-wrap gap-x-6 sm:gap-x-8">
            {adminSections.map(({ href, label }) => (
              <li key={href}>
                <NavLink
                  href={href}
                  className="flex min-h-11 min-w-11 items-center gap-2 border-b-2 border-transparent hover:border-gold aria-[current]:border-gold"
                >
                  {label}
                  {href === "/admin/enquiries" && (
                    <Suspense>
                      <NewCount />
                    </Suspense>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      <main id="main" tabIndex={-1} className="shell py-10">
        {children}
      </main>
    </>
  );
}

/** The site sends no email, so every page says when somebody has written. */
async function NewCount() {
  const counts = await countInbox().catch((error: unknown) => {
    logFailure("New enquiries could not be counted.", error);
    return null;
  });
  return counts && <NewEnquiries counted={{ count: counts.quotation.new + counts.contact.new }} />;
}
