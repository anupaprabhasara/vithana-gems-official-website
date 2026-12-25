import { expect, test } from "vitest";
import { defaultStoreSettings, storeSettingsSchema } from "@/lib/settings";

test("provisional defaults match the brief", () => {
  expect(defaultStoreSettings).toEqual({
    launchInventory: "individual-cut-and-polished",
    defaultCurrency: "USD",
    phoneOrWhatsApp: "required",
    soldPriceDisplay: "show-last-listed",
    enquiryRetention: "keep",
  });
});

test("the client alternatives are accepted", () => {
  expect(
    storeSettingsSchema.safeParse({
      ...defaultStoreSettings,
      defaultCurrency: "LKR",
      phoneOrWhatsApp: "optional-for-email-reply",
      soldPriceDisplay: "hide",
    }).success,
  ).toBe(true);
});

test("unknown values and extra keys are rejected", () => {
  for (const change of [{ defaultCurrency: "EUR" }, { showSalePrice: true }]) {
    expect(
      storeSettingsSchema.safeParse({ ...defaultStoreSettings, ...change })
        .success,
    ).toBe(false);
  }
});
