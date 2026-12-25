import type { ReactNode } from "react";
import { defaultStoreSettings } from "@/lib/settings";
import { liveNavigation, type SiteNavigation } from "@/lib/site";
import { CurrencyProvider } from "../currency";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

/** Everything around a public page. */
export function SiteShell({
  navigation = liveNavigation,
  children,
}: {
  navigation?: SiteNavigation;
  children: ReactNode;
}) {
  return (
    <CurrencyProvider initial={defaultStoreSettings.defaultCurrency}>
      <a
        href="#main"
        className="surface-white sr-only z-10 focus:not-sr-only focus:absolute focus:m-3 focus:p-3"
      >
        Skip to main content
      </a>
      <div className="flex min-h-dvh flex-col">
        <SiteHeader navigation={navigation} />
        <main id="main" tabIndex={-1} className="flex-1">
          {children}
        </main>
        <SiteFooter navigation={navigation} />
      </div>
    </CurrencyProvider>
  );
}
