import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { socialNetworks } from "@/lib/content";
import type { SiteLinks, SiteNavigation } from "@/lib/site";
import { getShellContent } from "@/server/content";
import type { PublicBrand } from "@/server/public-content";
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
  "inline-flex min-h-11 items-center text-white/85 decoration-gold underline-offset-4 hover:text-white hover:underline";

/** Sits on navy. Leaves out whatever the owner has not entered. */
export function BrandDetails({ brand }: { brand: PublicBrand }) {
  const { tagline, email, phone, whatsapp, address, hours, social } = brand;
  const digits = (number: string) => number.replace(/[^0-9]/g, "");
  const details: [label: string, value: ReactNode][] = [];
  const add = (label: string, href: string, text: string) =>
    details.push([
      label,
      <a key={label} href={href} rel="noopener noreferrer" className={linkStyles}>
        {text}
      </a>,
    ]);
  if (email) add("Email", `mailto:${email}`, email);
  if (phone) add("Phone", `tel:+${digits(phone)}`, phone);
  if (whatsapp) add("WhatsApp", `https://wa.me/${digits(whatsapp)}`, whatsapp);
  if (address) details.push(["Address", address]);
  if (hours) details.push(["Opening hours", hours]);

  return (
    <div className="-mt-8 flex flex-col gap-6">
      {tagline && <p className="max-w-prose text-white/80">{tagline}</p>}
      {details.length > 0 && (
        <dl className="flex flex-wrap gap-x-12 gap-y-4">
          {details.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="font-semibold">{label}</dt>
              <dd className="whitespace-pre-line text-white/85 wrap-anywhere">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {social.length > 0 && (
        <ul aria-label="Social media" className="flex flex-wrap gap-x-6">
          {social.map(({ network, url }) => (
            <li key={url}>
              <a href={url} rel="noopener noreferrer" className={linkStyles}>
                {socialNetworks[network].label}
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Sits on navy. */
export function FooterLinks({ groups }: { groups: SiteLinks["footer"] }) {
  if (groups.length === 0) return null;
  return (
    <nav
      aria-label="Footer"
      className="grid gap-8 border-t border-white/20 pt-8 min-[30rem]:grid-cols-2 lg:grid-cols-4"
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
