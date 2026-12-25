import Link from "next/link";
import { footerGroups, linkable, type SiteNavigation } from "@/lib/site";
import { Wordmark } from "./wordmark";

export function SiteFooter({ navigation }: { navigation: SiteNavigation }) {
  const groups = footerGroups
    .map(({ title, pages }) => ({ title, links: linkable(pages, navigation) }))
    .filter(({ links }) => links.length > 0);

  return (
    <footer className="surface-navy">
      <div className="shell flex flex-col gap-10 pt-12 pb-[max(3rem,env(safe-area-inset-bottom))]">
        <div>
          <Wordmark />
          <p className="mt-2 text-white/80">
            Gemstones from Sri Lanka, for local and international buyers.
          </p>
        </div>
        {groups.length > 0 && (
          <nav
            aria-label="Footer"
            className="grid gap-8 border-t border-white/20 pt-8 min-[30rem]:grid-cols-2 lg:grid-cols-4"
          >
            {groups.map(({ title, links }) => (
              <div key={title}>
                <h2 className="text-xl font-semibold">{title}</h2>
                <ul className="mt-2">
                  {links.map(({ href, label }) => (
                    <li key={href}>
                      <Link
                        href={href}
                        className="inline-flex min-h-11 items-center text-white/85 decoration-gold underline-offset-4 hover:text-white hover:underline"
                      >
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        )}
      </div>
    </footer>
  );
}
