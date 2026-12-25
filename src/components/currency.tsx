"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { currencies, type Currency } from "@/lib/money";

const CurrencyContext = createContext<{
  currency: Currency;
  choose: (currency: Currency) => void;
} | null>(null);

/** The currency shown everywhere below it. Prices are never converted. */
export function CurrencyProvider({
  initial,
  children,
}: {
  initial: Currency;
  children: ReactNode;
}) {
  const [currency, choose] = useState(initial);
  return (
    <CurrencyContext value={{ currency, choose }}>{children}</CurrencyContext>
  );
}

export function useCurrency() {
  const value = useContext(CurrencyContext);
  if (!value) throw new Error("useCurrency needs a CurrencyProvider");
  return value;
}

/** Sits on navy. */
export function CurrencySelector() {
  const { currency, choose } = useCurrency();
  return (
    <div role="group" aria-label="Currency" className="flex">
      {currencies.map((code) => (
        <button
          key={code}
          type="button"
          aria-pressed={code === currency}
          onClick={() => choose(code)}
          className="min-h-11 min-w-11 cursor-pointer border-b-2 border-transparent px-2 text-white/80 hover:text-white aria-pressed:border-gold aria-pressed:font-semibold aria-pressed:text-white"
        >
          {code}
        </button>
      ))}
    </div>
  );
}
