"use client";

import type { PublicGem } from "@/lib/gem";
import { formatMoney } from "@/lib/money";
import { useCurrency } from "../currency";

/** The listed price in the visitor's currency, or a note when it is hidden. */
export function Price({ prices }: { prices: PublicGem["prices"] }) {
  const { currency } = useCurrency();
  if (!prices) return <span className="text-slate">Price not shown</span>;
  return (
    <span className="font-semibold tabular-nums">
      {formatMoney(prices[currency], currency)}
    </span>
  );
}
