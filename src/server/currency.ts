import "server-only";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { CURRENCY_KEY, parseCurrency } from "@/lib/currency";
import type { Currency } from "@/lib/money";
import { defaultStoreSettings } from "@/lib/settings";
import { getServerSettings } from "./settings";

/**
 * This visitor's saved currency, or the store default. It belongs to one
 * request: never call it inside `use cache`.
 */
export async function savedCurrency(): Promise<Currency> {
  const saved = parseCurrency((await cookies()).get(CURRENCY_KEY)?.value);
  if (saved) return saved;
  // Settings are read for a real request, never ahead of one.
  await io();
  try {
    return (await getServerSettings()).defaultCurrency;
  } catch (error) {
    // The header must still work when the database does not.
    console.error("The store settings could not be read.", error);
    return defaultStoreSettings.defaultCurrency;
  }
}
