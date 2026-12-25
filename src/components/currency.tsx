"use client";

import { useRouter, useSearchParams } from "next/navigation";
import {
  createContext,
  Suspense,
  use,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { CURRENCY_KEY, parseCurrency, switchCurrency } from "@/lib/currency";
import { currencies, type Currency } from "@/lib/money";
import { Notice } from "./ui/feedback";

const CurrencyContext = createContext<{
  /** What the server found for this visitor when the page was requested. */
  saved: Promise<Currency>;
  chosen: Currency | null;
  choose: (currency: Currency) => void;
  /** New amounts and a new order are on their way. */
  pending: boolean;
  /** Remembers a choice made by an address. */
  adopt: (currency: Currency) => void;
  /** The search of the address from which a change of currency removed price limits. */
  clearedLimits: string | null;
} | null>(null);

/**
 * Holds the currency for everything below it. Prices are never converted.
 * Whatever reads it needs a Suspense boundary: the choice belongs to one
 * visitor, so it is never part of a page prepared in advance.
 */
export function CurrencyProvider({
  saved,
  children,
}: {
  saved: Promise<Currency>;
  children: ReactNode;
}) {
  const router = useRouter();
  const [chosen, setChosen] = useState<Currency | null>(null);
  const [clearedLimits, setClearedLimits] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const choose = useCallback(
    (currency: Currency) => {
      remember(currency);
      const { pathname, search, hash } = window.location;
      const next = switchCurrency(search, currency);
      // One transition, so amounts and price order change in the same moment.
      startTransition(() => {
        setChosen(currency);
        setClearedLimits(
          next.clearedLimits ? new URLSearchParams(next.search).toString() : null,
        );
        if (next.search !== search) {
          router.replace(pathname + next.search + hash, { scroll: false });
        }
        router.refresh();
      });
    },
    [router],
  );

  const adopt = useCallback((currency: Currency) => {
    if (currency !== remembered()) remember(currency);
    setChosen(currency);
  }, []);

  const value = useMemo(
    () => ({ saved, chosen, choose, adopt, pending, clearedLimits }),
    [saved, chosen, choose, adopt, pending, clearedLimits],
  );
  return (
    <CurrencyContext value={value}>
      <Suspense>
        <CurrencySync />
      </Suspense>
      {children}
    </CurrencyContext>
  );
}

export function useCurrency() {
  const value = useContext(CurrencyContext);
  if (!value) throw new Error("useCurrency needs a CurrencyProvider");
  const explicit = parseCurrency(useSearchParams().get(CURRENCY_KEY));
  const currency = explicit ?? value.chosen ?? use(value.saved);
  return { ...value, explicit, currency };
}

/** Keeps a choice made by an address, and follows one made in another tab. */
function CurrencySync() {
  const { currency, explicit, choose, adopt } = useCurrency();

  useEffect(() => {
    if (explicit) adopt(explicit);
  }, [explicit, adopt]);

  useEffect(() => {
    const follow = () => {
      const latest = remembered();
      if (latest && latest !== currency && !document.hidden) choose(latest);
    };
    window.addEventListener("focus", follow);
    document.addEventListener("visibilitychange", follow);
    return () => {
      window.removeEventListener("focus", follow);
      document.removeEventListener("visibilitychange", follow);
    };
  }, [currency, choose]);

  return null;
}

function remembered(): Currency | null {
  const value = document.cookie
    .split("; ")
    .find((item) => item.startsWith(`${CURRENCY_KEY}=`));
  return parseCurrency(value?.slice(CURRENCY_KEY.length + 1));
}

/** Holds nothing but the currency code. */
function remember(currency: Currency) {
  const year = 60 * 60 * 24 * 365;
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${CURRENCY_KEY}=${currency}; Path=/; Max-Age=${year}; SameSite=Lax${secure}`;
}

/** Sits on navy. */
export function CurrencySelector() {
  return (
    // Marks neither currency until this visitor's own is known.
    <Suspense fallback={<CurrencyButtons />}>
      <CurrentCurrency />
    </Suspense>
  );
}

function CurrentCurrency() {
  const { currency, choose, pending } = useCurrency();
  return <CurrencyButtons {...{ currency, choose, pending }} />;
}

function CurrencyButtons({
  currency,
  choose,
  pending = false,
}: {
  currency?: Currency;
  choose?: (currency: Currency) => void;
  pending?: boolean;
}) {
  return (
    <div role="group" aria-label="Currency" aria-busy={pending} className="flex transition-opacity aria-busy:opacity-60">
      {currencies.map((code) => (
        <button
          key={code}
          type="button"
          aria-pressed={currency && code === currency}
          onClick={() => choose?.(code)}
          className="min-h-11 min-w-11 cursor-pointer border-b-2 border-transparent px-2 text-white/80 hover:text-white aria-pressed:border-gold aria-pressed:font-semibold aria-pressed:text-white"
        >
          {code}
        </button>
      ))}
    </div>
  );
}

/**
 * Holds results that the server put in order by price in one currency. A page
 * kept from earlier, as Back shows, may be in the order of the other currency.
 * It then stays hidden, keeping its place, until the right order arrives.
 */
export function InPriceOrder({
  of: ordered,
  children,
}: {
  of: Currency;
  children: ReactNode;
}) {
  const router = useRouter();
  const { currency } = useCurrency();
  const outdated = currency !== ordered;

  useEffect(() => {
    if (!outdated) return;
    if (remembered() === currency) return router.refresh();
    // This browser keeps no cookies, so the address has to tell the server.
    const params = new URLSearchParams(window.location.search);
    params.set(CURRENCY_KEY, currency);
    router.replace(`${window.location.pathname}?${params}`, { scroll: false });
  }, [outdated, currency, router]);

  return (
    <div aria-busy={outdated} className={outdated ? "invisible" : undefined}>
      {children}
    </div>
  );
}

/** Says why price limits have disappeared. */
export function ClearedLimitsNotice() {
  const { clearedLimits, currency } = useCurrency();
  // Only on the page where it happened, not after moving on from there.
  const search = useSearchParams().toString();
  if (clearedLimits === null || clearedLimits !== search) return null;
  return (
    <Notice title="Your price limits were cleared">
      They were set in the other currency. Prices are now in {currency}.
    </Notice>
  );
}
