import Link from "next/link";
import { Suspense } from "react";
import type { SiteLinks, SiteNavigation } from "@/lib/site";
import { getShellContent } from "@/server/content";
import type { PublicBrand } from "@/server/public-content";
import { ContactDetails } from "./contact-details";
import { Wordmark } from "./wordmark";

export function SiteFooter({ navigation }: { navigation: SiteNavigation }) {
  return (
    <footer className="surface-navy">
      <div className="shell flex flex-col gap-10 pt-12 pb-[max(3rem,env(safe-area-inset-bottom))]">
        <Wordmark />
        <Suspense fallback={<div className="min-h-48" />}>
          <FooterContent navigation={navigation} />
        </Suspense>
      </div>
    </footer>
  );
}

async function FooterContent({ navigation }: { navigation: SiteNavigation }) {
  const { links, brand } = await getShellContent(navigation);
  return (
    <>
      <BrandDetails brand={brand} />
      <FooterLinks groups={links.footer} />
      {brand.smallPrint && <p className="text-white/80 wrap-anywhere">{brand.smallPrint}</p>}
    </>
  );
}

const linkStyles =
  "inline-flex min-h-11 min-w-11 items-center text-white/85 wrap-anywhere decoration-gold underline-offset-4 hover:text-white hover:underline";

/** Sits on navy. */
export function BrandDetails({ brand }: { brand: PublicBrand }) {
  return (
    <div className="-mt-8 flex flex-col gap-6">
      {brand.tagline && <p className="max-w-prose text-white/80">{brand.tagline}</p>}
      <ContactDetails brand={brand} on="navy" />
    </div>
  );
}

/** Sits on navy. */
export function FooterLinks({ groups }: { groups: SiteLinks["footer"] }) {
  if (groups.length === 0) return null;
  return (
    <nav
      aria-label="Footer"
      className="grid gap-x-6 gap-y-8 border-t border-white/20 pt-8 min-[22rem]:grid-cols-2 lg:grid-cols-4"
    >
      {groups.map(({ title, links }, index) => (
        <div key={index}>
          <h2 className="text-xl font-semibold wrap-anywhere">{title}</h2>
          <ul className="mt-2">
            {links.map(({ href, label }) => (
              <li key={href}>
                <Link href={href} className={linkStyles}>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
