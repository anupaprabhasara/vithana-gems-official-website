import type { ReactNode } from "react";
import type { SiteNavigation } from "@/lib/site";
import { CurrencySelector } from "../currency";
import { Drawer } from "../ui/drawer";
import { SearchForm } from "./search-form";

export function MobileMenu({
  navigation,
  children,
}: {
  navigation: SiteNavigation;
  /** The links, which may arrive after the rest of the page. */
  children: ReactNode;
}) {
  return (
    <Drawer
      label="Menu"
      icon="menu"
      trigger={<span className="sr-only sm:not-sr-only">Menu</span>}
      triggerClassName="flex min-h-11 min-w-11 cursor-pointer items-center gap-2 hover:text-gold"
      surface="surface-navy"
    >
      {navigation.search && <SearchForm />}
      {navigation.currency && <CurrencySelector />}
      <nav aria-label="Menu">{children}</nav>
    </Drawer>
  );
}
