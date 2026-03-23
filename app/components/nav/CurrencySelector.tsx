"use client";

import { useRouter } from "next/navigation";
import { CURRENCY_OPTIONS, DEFAULT_CURRENCY, isValidCurrency } from "@/lib/currency";
import styles from "./CurrencySelector.module.css";

export function CurrencySelector({
  currentCurrency,
}: {
  currentCurrency?: string;
}) {
  const router = useRouter();
  const normalized =
    currentCurrency === "uk"
      ? "gb"
      : currentCurrency === "eu"
        ? "de"
        : currentCurrency;
  const value = normalized && isValidCurrency(normalized) ? normalized : DEFAULT_CURRENCY;

  const handleChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const next = e.target.value;
    if (!isValidCurrency(next)) return;

    const res = await fetch("/api/currency", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currency: next }),
    });
    if (res.ok) {
      window.dispatchEvent(new CustomEvent("steamless:currency", { detail: next }));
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
