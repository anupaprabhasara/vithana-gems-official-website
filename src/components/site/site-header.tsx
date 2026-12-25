import { Suspense } from "react";
import { savedPages, sitePages, type SiteNavigation } from "@/lib/site";
import { getShellContent } from "@/server/content";
import { SavedCount } from "../saved/saved-count";
import { CurrencySelector } from "../currency";
import { Icon, type IconName } from "../ui/icon";
import { MobileMenu } from "./mobile-menu";
import { NavLink } from "./nav-link";
import { SearchForm } from "./search-form";
import { Wordmark } from "./wordmark";

export function SiteHeader({ navigation }: { navigation: SiteNavigation }) {
  const saved = savedPages.filter(
    (page) => navigation.pages === "published" || navigation.pages.includes(page),
  );
  // The wordmark already leads home, so home alone needs no menu.
  const hasMenu =
    navigation.search ||
    navigation.currency ||
    navigation.pages === "published" ||
    navigation.pages.some((page) => page !== "home");

  return (
    // Stays on screen, unless the screen is very low. On wide screens only the row
    // of links stays (the row above is 5rem), until the keyboard enters the header.
    <header className="surface-navy top-0 z-10 border-b border-gold/60 [@media(min-height:30rem)]:sticky lg:-top-20 lg:has-focus-visible:top-0">
      <div className="shell grid grid-cols-[1fr_auto_1fr] items-center gap-x-2 py-3 lg:gap-x-8 lg:pt-6">
        <div>
          {hasMenu && (
            <div className="lg:hidden">
              <MobileMenu navigation={navigation}>
                <Suspense>
                  <MenuLinks navigation={navigation} />
                </Suspense>
              </MobileMenu>
            </div>
          )}
          {navigation.search && (
            <div className="hidden max-w-60 lg:block">
              <SearchForm />
            </div>
          )}
        </div>
        <Wordmark />
        <div className="flex items-center justify-end lg:gap-2 xl:gap-6">
          {navigation.currency && (
            <div className="hidden lg:mr-2 lg:block xl:mr-0">
              <CurrencySelector />
            </div>
          )}
          {saved.map((page: (typeof savedPages)[number] & IconName) => (
            <NavLink
              key={page}
              href={sitePages[page].href}
              // Small phones have room for one; Compare stays in the menu.
              className={`${page === "compare" ? "hidden sm:flex" : "flex"} relative min-h-11 min-w-11 items-center justify-center gap-2 hover:text-gold xl:gap-4 aria-[current]:text-gold`}
            >
              <Icon name={page} />
              <span className="sr-only xl:not-sr-only">
                {sitePages[page].label}
              </span>
              {/* On the corner of the icon, so nothing moves when it appears. */}
              <SavedCount
                list={page}
                className="absolute top-0.5 left-6 min-w-4.5 bg-gold px-1 text-center text-sm leading-4.5 font-semibold text-navy xl:left-3.5"
              />
            </NavLink>
          ))}
        </div>
      </div>
      <div className="hidden min-h-14 lg:block">
        {/* Shows no links until the owner's own are known, but keeps their place. */}
        <Suspense>
          <HeaderLinks navigation={navigation} />
        </Suspense>
      </div>
    </header>
  );
}

async function HeaderLinks({ navigation }: { navigation: SiteNavigation }) {
  const { header } = (await getShellContent(navigation)).links;
  if (header.length === 0) return null;
  return (
    <nav aria-label="Main" className="pb-3">
      <ul className="shell flex flex-wrap justify-center gap-x-10">
        {header.map(({ href, label }) => (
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
  );
}

async function MenuLinks({ navigation }: { navigation: SiteNavigation }) {
  const { menu } = (await getShellContent(navigation)).links;
  const listAt = (href: string) => savedPages.find((page) => sitePages[page].href === href);
  return (
    <ul>
      {menu.map(({ href, label }) => (
        <li key={href} className="border-b border-white/20">
          <NavLink
            href={href}
            className="flex min-h-13 items-center gap-3 font-serif text-2xl hover:text-gold aria-[current]:text-gold"
          >
            {label}
            {listAt(href) && (
              <SavedCount list={listAt(href)!} className="font-sans text-lg text-gold" />
            )}
          </NavLink>
        </li>
      ))}
    </ul>
  );
}
