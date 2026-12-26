import type { ReactNode } from "react";
import { socialNetworks } from "@/lib/content";
import type { PublicBrand } from "@/server/public-content";
import { actionLinkStyles } from "../ui/button";

const tones = {
  navy: {
    link: "inline-flex min-h-11 min-w-11 items-center text-white/85 decoration-gold underline-offset-4 hover:text-white hover:underline",
    text: "text-white/85",
    list: "flex flex-wrap gap-x-12 gap-y-4",
  },
  white: {
    link: actionLinkStyles,
    text: "",
    list: "flex flex-col gap-4",
  },
};

export const hasContactDetails = ({ email, phone, whatsapp, address, hours, social }: PublicBrand) =>
  Boolean(email || phone || whatsapp || address || hours || social.length);

/** Leaves out whatever the owner has not entered. */
export function ContactDetails({
  brand: { email, phone, whatsapp, address, hours, social },
  on,
}: {
  brand: PublicBrand;
  on: keyof typeof tones;
}) {
  const tone = tones[on];
  const digits = (number: string) => number.replace(/[^0-9]/g, "");
  const details: [label: string, value: ReactNode][] = [];
  const add = (label: string, href: string, text: string) =>
    details.push([
      label,
      <a key={label} href={href} rel="noopener noreferrer" className={tone.link}>
        {text}
      </a>,
    ]);
  if (email) add("Email", `mailto:${email}`, email);
  if (phone) add("Phone", `tel:+${digits(phone)}`, phone);
  if (whatsapp) add("WhatsApp", `https://wa.me/${digits(whatsapp)}`, whatsapp);
  // As high as the links beside it, so that the first lines stand level.
  const tell = (label: string, text: string) =>
    details.push([
      label,
      <p key={label} className="py-2.5">
        {text}
      </p>,
    ]);
  if (address) tell("Address", address);
  if (hours) tell("Opening hours", hours);

  return (
    <>
      {details.length > 0 && (
        <dl className={tone.list}>
          {details.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="font-semibold">{label}</dt>
              <dd className={`whitespace-pre-line wrap-anywhere ${tone.text}`}>{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {social.length > 0 && (
        <ul aria-label="Social media" className="flex flex-wrap gap-x-6">
          {social.map(({ network, url }) => (
            <li key={url}>
              <a href={url} rel="noopener noreferrer" className={tone.link}>
                {socialNetworks[network].label}
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
