import { formatDecimal, parseDecimal } from "./decimal";

export const currencies = ["USD", "LKR"] as const;
export type Currency = (typeof currencies)[number];

/** Both currencies have two decimal places: US cents and Sri Lankan cents. */
const MINOR_PLACES = 2;

export const parseMoney = (text: string) => parseDecimal(text, MINOR_PLACES);

/** "850.00", as it is typed into a form. */
export const moneyText = (minor: number) => formatDecimal(minor, MINOR_PLACES);

/** "USD 850.00". Identical on server and browser, whatever the locale. */
export function formatMoney(minor: number, currency: Currency): string {
  const [whole, cents] = formatDecimal(minor, MINOR_PLACES).split(".");
  return `${currency} ${whole.replace(/\B(?=(\d{3})+$)/g, ",")}.${cents}`;
}
