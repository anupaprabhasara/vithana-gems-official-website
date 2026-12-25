import { expect, test } from "vitest";
import {
  contactProblems,
  contactSchema,
  parsePhone,
  quotationProblems,
  quotationSchema,
} from "@/lib/enquiry";
import { parseTypedMoney } from "@/lib/money";
import { quotationInput, contactInput } from "../setup/enquiry";

test.each([
  ["+94 77 123 4567", "+94771234567"],
  ["+94 (0)77 123 4567", "+94771234567"],
  ["+94 077 123 4567", "+94771234567"],
  ["0094-77-123-4567", "+94771234567"],
  ["+44 20 7946 0958", "+442079460958"],
  ["+1 (202) 555-0143", "+12025550143"],
  ["+49.30.123456", "+4930123456"],
  // Without a country code the seller could not call from Sri Lanka.
  ["077 123 4567", null],
  ["+0771234567", null],
  ["+94 77", null],
  ["+1234567890123456", null],
  ["+94 77 CALL ME", null],
])("reads the phone number %s", (text, expected) => expect(parsePhone(text)).toBe(expected));

test.each([
  ["250000", 25_000_000],
  ["250,000", 25_000_000],
  ["1,250,000.50", 125_000_050],
  ["0", null],
  ["-5", null],
  ["2,50", null],
  ["250.000,00", null],
  ["12.345", null],
  ["1e5", null],
  ["LKR 5", null],
])("reads the offer %s", (text, expected) => expect(parseTypedMoney(text)).toBe(expected));

test("a complete request is accepted and tidied", () => {
  const input = quotationInput({
    name: "  Zoë\n Ångström-李 ",
    message: "One\r\nTwo\u0000",
    offer: "",
  });
  expect(quotationSchema.parse(input)).toMatchObject({
    name: "Zoë Ångström-李",
    message: "One\nTwo",
    offer: null,
    phone: "+94771234567",
  });
  expect(quotationProblems(input, "required")).toBeNull();
});

test("the phone number follows the store's rule and the way to reply", () => {
  const problems = (contactMethod: string, rule: "required" | "optional-for-email-reply") =>
    quotationProblems(quotationInput({ phone: " ", contactMethod }), rule);
  expect(problems("email", "required")).toHaveProperty("phone");
  expect(problems("email", "optional-for-email-reply")).toBeNull();
  expect(problems("phone", "optional-for-email-reply")).toHaveProperty("phone");
  expect(problems("whatsapp", "optional-for-email-reply")).toHaveProperty("phone");
});

test("every wrong field is named at once, and unknown fields are refused", () => {
  const wrong = quotationInput({
    name: " ",
    email: "nobody",
    country: "",
    contactMethod: "fax",
    phone: "12",
    offer: "lots",
    message: "x".repeat(2001),
    website: "https://spam.example",
  });
  expect(Object.keys(quotationProblems(wrong, "required")!).sort()).toEqual(
    ["contactMethod", "country", "email", "message", "name", "offer", "phone", "website"],
  );
  expect(quotationSchema.safeParse(quotationInput({ listedMinor: 1 })).success).toBe(false);
  expect(Object.keys(contactProblems(contactInput({ subject: "", message: "\n" }))!)).toEqual([
    "subject",
    "message",
  ]);
  // A line break in a subject could add headers to an email.
  expect(contactSchema.parse(contactInput({ subject: "Hi\r\nBcc: a@b.c" })).subject).toBe(
    "Hi Bcc: a@b.c",
  );
});
