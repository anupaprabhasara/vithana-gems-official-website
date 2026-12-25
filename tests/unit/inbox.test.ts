import { expect, test } from "vitest";
import { contactLinks } from "@/lib/inbox";
import { dayText, sriLankanDay, startOfDay } from "@/lib/time";

const enquiry = {
  reference: "Q-2345-6789",
  kind: "quotation" as const,
  name: "Test & Visitor",
  email: "a+b?cc=x@example.com",
  phone: "+94771234567",
  contactMethod: "whatsapp" as const,
  about: "Demo Blue Sapphire (VG-001)",
};

test("contact links start with the preferred way and carry the reference", () => {
  const links = contactLinks(enquiry);
  expect(links.map(({ method }) => method)).toEqual(["whatsapp", "email", "phone"]);
  const [whatsapp, email, phone] = links.map(({ href }) => new URL(href));
  expect(whatsapp.origin + whatsapp.pathname).toBe("https://wa.me/94771234567");
  expect(whatsapp.searchParams.get("text")).toContain("Hello Test & Visitor");
  expect(whatsapp.searchParams.get("text")).toContain("Q-2345-6789");
  expect(phone.href).toBe("tel:+94771234567");
  expect(decodeURIComponent(email.pathname)).toBe(enquiry.email);
  // What the visitor typed cannot add recipients.
  expect([...email.searchParams.keys()]).toEqual(["subject"]);
  expect(email.searchParams.get("subject")).toContain("Q-2345-6789");
});

test("without a phone number only email is offered", () => {
  const links = contactLinks({ ...enquiry, kind: "contact", phone: null, contactMethod: null });
  expect(links.map(({ method }) => method)).toEqual(["email"]);
});

test("days begin at midnight in Sri Lanka", () => {
  expect(sriLankanDay(new Date("2026-12-25T18:29:59Z"))).toBe("2026-12-25");
  expect(sriLankanDay(new Date("2026-12-25T18:30:00Z"))).toBe("2026-12-26");
  expect(startOfDay("2026-12-26").toISOString()).toBe("2026-12-25T18:30:00.000Z");
  expect(startOfDay("2026-12-31", 1)).toEqual(startOfDay("2027-01-01"));
  expect(dayText("2026-12-26")).toBe("26 December 2026");
});
