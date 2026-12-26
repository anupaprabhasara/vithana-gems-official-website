import { z } from "zod";
import "./zod-in-browser";
import { currencies } from "./money";

export const storeSettingsSchema = z.strictObject({
  launchInventory: z.enum(["individual-cut-and-polished", "approved-categories"]),
  defaultCurrency: z.enum(currencies),
  phoneOrWhatsApp: z.enum(["required", "optional-for-email-reply"]),
  soldPriceDisplay: z.enum(["show-last-listed", "hide"]),
  enquiryRetention: z.enum(["keep", "12-months", "24-months", "36-months"]),
});

export type StoreSettings = z.infer<typeof storeSettingsSchema>;

/**
 * Provisional choices awaiting owner confirmation (see docs/vithana/BRIEF.md).
 * The actual sale price is private under every setting and has no option here.
 */
export const defaultStoreSettings: Readonly<StoreSettings> = Object.freeze(
  storeSettingsSchema.parse({
    launchInventory: "individual-cut-and-polished",
    defaultCurrency: "USD",
    phoneOrWhatsApp: "required",
    soldPriceDisplay: "show-last-listed",
    enquiryRetention: "keep",
  }),
);

/** Months after the last change to a request, or null to keep everything. */
export const retentionMonths: Record<StoreSettings["enquiryRetention"], number | null> = {
  keep: null,
  "12-months": 12,
  "24-months": 24,
  "36-months": 36,
};

export type SettingKey = keyof StoreSettings;

/** What the administrator reads at /admin/settings. */
export const settingTexts: {
  [K in SettingKey]: { label: string; hint: string; choices: Record<StoreSettings[K], string> };
} = {
  launchInventory: {
    label: "Product range",
    hint: "Limits what may be newly published. Listings that are already public stay as they are.",
    choices: {
      "individual-cut-and-polished": "Individual cut and polished gems only",
      "approved-categories": "Also other products, in categories marked for them",
    },
  },
  defaultCurrency: {
    label: "First currency shown",
    hint: "For visitors who have not chosen a currency themselves.",
    choices: { USD: "US dollars (USD)", LKR: "Sri Lankan rupees (LKR)" },
  },
  phoneOrWhatsApp: {
    label: "Phone or WhatsApp number in a quotation request",
    hint: "The server checks this too.",
    choices: {
      required: "Always required",
      "optional-for-email-reply": "Optional when the visitor wants a reply by email",
    },
  },
  soldPriceDisplay: {
    label: "Price of sold gems",
    hint: "The actual sale price is never shown.",
    choices: {
      "show-last-listed": "Show the last listed price",
      hide: "Hide the price and keep the listing",
    },
  },
  enquiryRetention: {
    label: "How long buyers' details are kept",
    hint: "Nothing is ever removed by itself. Once this choice is confirmed, Personal data lists the older requests and you remove their details there.",
    choices: {
      keep: "Keep them until I remove them one by one",
      "12-months": "12 months after the last change to a request",
      "24-months": "24 months after the last change to a request",
      "36-months": "36 months after the last change to a request",
    },
  },
};
export const settingKeys = Object.keys(settingTexts) as SettingKey[];
