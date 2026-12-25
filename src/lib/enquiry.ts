import { z } from "zod";
import { countryCodes } from "./countries";
import { referenceSchema } from "./gem-input";
import { currencies, parseMoney } from "./money";
import type { StoreSettings } from "./settings";

// The browser and the server check with these same rules.

export const enquiryKinds = ["quotation", "contact"] as const;
export type EnquiryKind = (typeof enquiryKinds)[number];

export const enquiryStates = {
  quotation: ["new", "contacted", "quoted", "won", "lost"],
  contact: ["new", "replied", "closed"],
} as const satisfies Record<EnquiryKind, readonly string[]>;
export type EnquiryState = (typeof enquiryStates)[EnquiryKind][number];

export const contactMethods = ["email", "phone", "whatsapp"] as const;
export type ContactMethod = (typeof contactMethods)[number];
export const contactMethodLabels: Record<ContactMethod, string> = {
  email: "Email",
  phone: "Phone call",
  whatsapp: "WhatsApp",
};

export const MESSAGE_LENGTH = 2000;

/** One line: no line breaks or control characters. */
const line = (max: number, missing: string) =>
  z
    .string()
    .transform((text) => text.replace(/[\s\p{Cc}]+/gu, " ").trim())
    .pipe(z.string().min(1, missing).max(max, `Use ${max} characters or fewer.`));

const message = z
  .string()
  .transform((text) =>
    text
      .replace(/\r\n?/g, "\n")
      .replace(/[^\P{Cc}\n\t]/gu, "")
      .trim(),
  )
  .pipe(z.string().max(MESSAGE_LENGTH, `Use ${MESSAGE_LENGTH} characters or fewer.`));

/** "+94 (0)77 123 4567" and "0094 77 123 4567" both become "+94771234567". */
export function parsePhone(text: string): string | null {
  const compact = text
    .replace("(0)", "")
    .replace(/[\s().\-\u2010-\u2015]/g, "")
    .replace(/^00/, "+")
    // The zero of a Sri Lankan local number is never dialled after the code.
    .replace(/^\+940/, "+94");
  return /^\+[1-9]\d{7,14}$/.test(compact) ? compact : null;
}

const phone = z
  .string()
  .trim()
  .transform((text, context) => {
    if (text === "") return null;
    const number = parsePhone(text);
    if (number) return number;
    context.addIssue({
      code: "custom",
      message: "Enter the full number with its country code, for example +94 77 123 4567.",
    });
    return z.NEVER;
  });

/** Accepts "265000", "265,000" and "265,000.00". Anything unclear is refused. */
export function parseOffer(text: string): number | null {
  const grouped = /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(text);
  return parseMoney(grouped ? text.replaceAll(",", "") : text);
}

const offer = z
  .string()
  .trim()
  .transform((text, context) => {
    if (text === "") return null;
    const minor = parseOffer(text);
    if (minor !== null) return minor;
    context.addIssue({
      code: "custom",
      message: "Enter an amount above zero in figures only, for example 1,250.00.",
    });
    return z.NEVER;
  });

const shared = {
  /** Made by the browser for one request, so that sending it twice saves it once. */
  submissionKey: z.string().regex(/^[0-9a-f]{32}$/),
  /** The spam trap. People never see it. */
  website: z.literal(
    "",
    "Something filled in a hidden field that must stay empty. Reload the page and try again.",
  ),
  name: line(100, "Enter your name."),
  email: z.string().trim().max(254, "Use 254 characters or fewer.").pipe(
    z.email("Enter an email address such as name@example.com."),
  ),
};

export const quotationSchema = z.strictObject({
  ...shared,
  /** Which stone, and the price that the visitor was looking at. */
  reference: referenceSchema,
  currency: z.enum(currencies),
  seenPriceMinor: z.int().positive(),
  country: z.enum(countryCodes, "Choose your country."),
  contactMethod: z.enum(contactMethods, "Choose how we should reply."),
  phone,
  offer,
  message,
});
export type QuotationInput = z.output<typeof quotationSchema>;

export const contactSchema = z.strictObject({
  ...shared,
  subject: line(150, "Enter a subject."),
  message: message.pipe(z.string().min(1, "Enter your message.")),
});
export type ContactInput = z.output<typeof contactSchema>;

export const phoneNeeded = (
  rule: StoreSettings["phoneOrWhatsApp"],
  method: unknown,
): boolean => rule === "required" || method === "phone" || method === "whatsapp";

export const PHONE_MISSING = "Enter a phone or WhatsApp number.";

export type FieldProblems = Record<string, string>;

/** The first message for each field. */
export function fieldProblems(error: z.ZodError): FieldProblems {
  const problems: FieldProblems = {};
  for (const { path, message } of error.issues) problems[String(path[0] ?? "")] ??= message;
  return problems;
}

/** What the browser checks before sending. Null means that nothing is wrong. */
export function contactProblems(input: unknown): FieldProblems | null {
  const { error } = contactSchema.safeParse(input);
  return error ? fieldProblems(error) : null;
}

export function quotationProblems(
  input: Record<string, unknown>,
  rule: StoreSettings["phoneOrWhatsApp"],
): FieldProblems | null {
  const { error } = quotationSchema.safeParse(input);
  const problems = error ? fieldProblems(error) : {};
  if (phoneNeeded(rule, input.contactMethod) && !String(input.phone ?? "").trim()) {
    problems.phone = PHONE_MISSING;
  }
  return Object.keys(problems).length ? problems : null;
}

/** Why nothing was saved, with the HTTP status of each answer. */
export const refusalStatus = {
  invalid: 400,
  "wrong-origin": 403,
  "price-changed": 409,
  unavailable: 409,
  "key-reused": 409,
  "too-large": 413,
  "wrong-type": 415,
  "too-many": 429,
  /** It is not known whether the request was saved. Sending it again is safe. */
  failed: 503,
} as const;

export type Refusal = {
  ok: false;
  code: keyof typeof refusalStatus;
  message: string;
  problems?: FieldProblems;
};
export type EnquiryAnswer = { ok: true; reference: string } | Refusal;
