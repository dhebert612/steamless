"use client";

import { useCurrencyContext } from "@/app/components/CurrencyProvider";

export interface CurrencyInfo {
  /** Steam region code (e.g. "us", "de", "gb") */
  cc: string;
  /** ISO 4217 code (e.g. "USD", "EUR", "GBP") */
  iso: string;
  /** Exchange rate: units of this currency per 1 USD */
  rate: number;
}

export interface CurrencyInfoWithRates extends CurrencyInfo {
  rates: Record<string, number>;
}

/** Reads currency from CurrencyProvider (session-backed). */
export function useCurrencyRates(): CurrencyInfo {
  const ctx = useCurrencyContext();
  if (ctx) {
    return { cc: ctx.cc, iso: ctx.iso, rate: ctx.rate };
  }
  return { cc: "us", iso: "USD", rate: 1 };
}

/** Same as useCurrencyRates but also returns the full rates map for conversions. */
export function useCurrencyRatesWithRates(): CurrencyInfoWithRates {
  const ctx = useCurrencyContext();
  if (ctx) {
    return { cc: ctx.cc, iso: ctx.iso, rate: ctx.rate, rates: ctx.rates };
  }
  return { cc: "us", iso: "USD", rate: 1, rates: {} };
}

/** Format a USD price in the given currency. */
export function formatPrice(usdAmount: number, iso: string, rate: number): string {
  if (usdAmount === 0) return "Free";
  const converted = usdAmount * rate;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: iso,
      maximumFractionDigits: 2,
      currencyDisplay: "narrowSymbol",
    }).format(converted);
  } catch {
    return `$${usdAmount.toFixed(2)}`;
  }
}

/** Get the currency symbol for an ISO code. */
export function getCurrencySymbol(iso: string): string {
  try {
    const parts = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: iso,
      currencyDisplay: "narrowSymbol",
    }).formatToParts(0);
    return parts.find((p) => p.type === "currency")?.value ?? "$";
  } catch {
    return "$";
  }
}
