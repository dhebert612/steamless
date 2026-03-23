"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from "react";
import { CC_TO_CURRENCY } from "@/lib/currency";

interface CurrencyContextValue {
  cc: string;
  iso: string;
  rate: number;
  rates: Record<string, number>;
  setCurrency: (cc: string) => void;
}

const CurrencyContext = createContext<CurrencyContextValue | null>(null);

export function CurrencyProvider({
  initialCurrency,
  initialRates,
  children,
}: {
  initialCurrency: string;
  initialRates?: Record<string, number>;
  children: React.ReactNode;
}) {
  const [cc, setCc] = useState(initialCurrency);
  const [rates, setRates] = useState<Record<string, number>>(initialRates ?? {});

  useEffect(() => {
    setCc(initialCurrency);
  }, [initialCurrency]);

  useEffect(() => {
    const handler = (e: Event) => setCc((e as CustomEvent<string>).detail);
    window.addEventListener("steamless:currency", handler);
    return () => window.removeEventListener("steamless:currency", handler);
  }, []);

  useEffect(() => {
    fetch("/api/currency/rates")
      .then((r) => (r.ok ? r.json() : {}))
      .then((data) => setRates(data))
      .catch(() => {});
  }, []);

  const iso = CC_TO_CURRENCY[cc] ?? "USD";
  const rate = iso === "USD" ? 1 : (rates[iso] ?? 1);

  const setCurrency = useCallback((next: string) => {
    setCc(next);
  }, []);

  return (
    <CurrencyContext.Provider
      value={{ cc, iso, rate, rates, setCurrency }}
    >
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrencyContext() {
  return useContext(CurrencyContext);
}
