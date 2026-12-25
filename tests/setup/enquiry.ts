import { randomBytes } from "node:crypto";

export const newKey = () => randomBytes(16).toString("hex");

/** What the form for VG-001 sends. The person is made up. */
export const quotationInput = (change: Record<string, unknown> = {}) => ({
  submissionKey: newKey(),
  website: "",
  reference: "VG-001",
  currency: "USD",
  seenPriceMinor: 85_000,
  name: "Test Visitor",
  email: "visitor@example.com",
  country: "LK",
  contactMethod: "email",
  phone: "+94 77 123 4567",
  offer: "",
  message: "",
  ...change,
});

export const contactInput = (change: Record<string, unknown> = {}) => ({
  submissionKey: newKey(),
  website: "",
  name: "Test Visitor",
  email: "visitor@example.com",
  subject: "Opening hours",
  message: "When are you open?",
  ...change,
});
