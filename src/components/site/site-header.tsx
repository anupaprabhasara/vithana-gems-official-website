import {
  headerPages,
  linkable,
  savedPages,
  sitePages,
  type SiteNavigation,
} from "@/lib/site";
import { CurrencySelector } from "../currency";
import { Icon, type IconName } from "../ui/icon";
import { MobileMenu } from "./mobile-menu";
import { NavLink } from "./nav-link";
import { SearchForm } from "./search-form";
import { Wordmark } from "./wordmark";

export function SiteHeader({ navigation }: { navigation: SiteNavigation }) {
  const pages = linkable(headerPages, navigation);
  const saved = savedPages.filter((page) => navigation.pages.includes(page));
  // The wordmark already leads home, so home alone needs no menu.
  const hasMenu =
    navigation.search ||
    navigation.currency ||
    navigation.pages.some((page) => page !== "home");

  return (
    <header className="surface-navy border-b border-gold/60">
      <div className="shell grid grid-cols-[1fr_auto_1fr] items-center gap-x-2 py-3 lg:gap-x-8 lg:pt-6">
        <div>
          {hasMenu && (
            <div className="lg:hidden">
              <MobileMenu navigation={navigation} />
            </div>
          )}
          {navigation.search && (
            <div className="hidden max-w-60 lg:block">
              <SearchForm />
            </div>
          )}
        </div>
        <Wordmark />
        <div className="flex items-center justify-end lg:gap-2">
          {navigation.currency && (
            <div className="hidden lg:mr-2 lg:block">
              <CurrencySelector />
            </div>
          )}
          {saved.map((page: (typeof savedPages)[number] & IconName) => (
            <NavLink
              key={page}
              href={sitePages[page].href}
              // Small phones have room for one; Compare stays in the menu.
              className={`${page === "compare" ? "hidden sm:flex" : "flex"} min-h-11 min-w-11 items-center justify-center gap-2 hover:text-gold aria-[current]:text-gold`}
            >
              <Icon name={page} />
              <span className="sr-only xl:not-sr-only">
                {sitePages[page].label}
              </span>
            </NavLink>
          ))}
        </div>
      </div>
      {pages.length > 0 && (
        <nav aria-label="Main" className="hidden pb-3 lg:block">
          <ul className="shell flex justify-center gap-10">
            {pages.map(({ href, label }) => (
              <li key={href}>
                <NavLink
                  href={href}
                  className="flex min-h-11 items-center border-b-2 border-transparent hover:border-gold aria-[current]:border-gold"
                >
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}
