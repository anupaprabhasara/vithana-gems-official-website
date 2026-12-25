import type { ContactMethod, EnquiryKind, EnquiryState } from "./enquiry";

export const stateLabels: Record<EnquiryState, string> = {
  new: "New",
  contacted: "Contacted",
  quoted: "Quoted",
  won: "Won",
  lost: "Lost",
  replied: "Replied",
  closed: "Closed",
};

/** Nothing more is expected, so a planned follow-up is dropped. */
export const finalStates: readonly EnquiryState[] = ["won", "lost", "closed"];

/** Recording one of these means that the visitor has had an answer. */
export const answeredStates: readonly EnquiryState[] = ["contacted", "quoted", "won", "replied"];

export const NOTE_LENGTH = 2000;

export type ContactLink = { method: ContactMethod; href: string; value: string };

/**
 * Opens the seller's own mail, phone or WhatsApp with the reference filled in.
 * Nothing is sent until the seller sends it. The preferred way comes first.
 */
export function contactLinks(enquiry: {
  reference: string;
  kind: EnquiryKind;
  name: string;
  email: string;
  phone: string | null;
  contactMethod: ContactMethod | null;
  about: string;
}): ContactLink[] {
  const { reference, kind, name, email, phone, contactMethod, about } = enquiry;
  const request = kind === "quotation" ? "quotation request" : "message";
  const subject = encodeURIComponent(`Your ${request} ${reference}: ${about}`);
  const greeting = encodeURIComponent(
    `Hello ${name}, this is Vithana Gems about your ${request} ${reference}: ${about}.`,
  );
  const address = encodeURIComponent(email).replace("%40", "@");
  const links: ContactLink[] = [
    { method: "email", href: `mailto:${address}?subject=${subject}`, value: email },
  ];
  if (phone) {
    links.push(
      {
        method: "whatsapp",
        href: `https://wa.me/${phone.replace("+", "")}?text=${greeting}`,
        value: phone,
      },
      { method: "phone", href: `tel:${phone}`, value: phone },
    );
  }
  return links.sort(
    (a, b) => Number(b.method === contactMethod) - Number(a.method === contactMethod),
  );
}
