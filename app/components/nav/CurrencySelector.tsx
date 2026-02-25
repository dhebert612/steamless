"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { CURRENCY_OPTIONS, DEFAULT_CURRENCY, isValidCurrency } from "@/lib/currency";
import styles from "./CurrencySelector.module.css";

const CURRENCY_COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 year

function setCurrencyCookie(value: string) {
  document.cookie = `currency=${encodeURIComponent(value)}; path=/; max-age=${CURRENCY_COOKIE_MAX_AGE}; SameSite=Lax`;
}

export function CurrencySelector({
  currentCurrency,
}: {
  currentCurrency?: string;
}) {
  const router = useRouter();
  // Normalize: "uk" -> "gb", "eu" -> "de" for backward compat
  const normalized =
    currentCurrency === "uk"
      ? "gb"
      : currentCurrency === "eu"
        ? "de"
        : currentCurrency;
  const value = normalized && isValidCurrency(normalized) ? normalized : DEFAULT_CURRENCY;

  // Persist preference on mount when no cookie exists (e.g. default USD)
  useEffect(() => {
    if (!currentCurrency) {
      setCurrencyCookie(DEFAULT_CURRENCY);
    }
  }, [currentCurrency]);

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const next = e.target.value;
    if (isValidCurrency(next)) {
      setCurrencyCookie(next);
      window.dispatchEvent(new CustomEvent('steamless:currency', { detail: next }));
      router.refresh();
    }
  };

  return (
    <div className={styles.wrapper}>
      <label htmlFor="currency-select" className={styles.label}>
        Currency
      </label>
      <select
        id="currency-select"
        value={value}
        onChange={handleChange}
        className={styles.select}
        aria-label="Select currency for prices"
      >
        {CURRENCY_OPTIONS.map(({ code, label }) => (
          <option key={code} value={code}>
            {label}
          </option>
        ))}
      </select>
    </div>
  );
}
