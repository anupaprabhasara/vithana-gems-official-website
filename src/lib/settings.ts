import { z } from "zod";
import { currencies } from "./money";

export const storeSettingsSchema = z.strictObject({
  launchInventory: z.enum(["individual-cut-and-polished"]),
  defaultCurrency: z.enum(currencies),
  phoneOrWhatsApp: z.enum(["required", "optional-for-email-reply"]),
  soldPriceDisplay: z.enum(["show-last-listed", "hide"]),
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
  }),
);
