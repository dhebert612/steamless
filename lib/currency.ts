/**
 * Steam store region/currency codes. Verified to work with appdetails API.
 * Some codes (e.g. uk) may return USD; use gb for UK. Source: SteamDB.
 */
export const CURRENCY_OPTIONS = [
  { code: "us", label: "USD ($)" },
  { code: "ca", label: "CAD ($)" },
  { code: "gb", label: "GBP (£)" },
  { code: "de", label: "EUR (€)" },
  { code: "au", label: "AUD ($)" },
  { code: "jp", label: "JPY (¥)" },
  { code: "br", label: "BRL (R$)" },
  { code: "mx", label: "MXN ($)" },
  { code: "kr", label: "KRW (₩)" },
  { code: "in", label: "INR (₹)" },
  { code: "ch", label: "CHF (Fr)" },
  { code: "nz", label: "NZD ($)" },
  { code: "sg", label: "SGD ($)" },
  { code: "hk", label: "HKD ($)" },
  { code: "no", label: "NOK (kr)" },
  { code: "th", label: "THB (฿)" },
  { code: "tw", label: "TWD ($)" },
  { code: "za", label: "ZAR (R)" },
] as const;

export type CurrencyCode = (typeof CURRENCY_OPTIONS)[number]["code"];

export const VALID_CURRENCIES = new Set<string>(
  CURRENCY_OPTIONS.map((c) => c.code)
);

export const DEFAULT_CURRENCY: CurrencyCode = "us";

export function isValidCurrency(code: string): code is CurrencyCode {
  return VALID_CURRENCIES.has(code);
}

/** Steam cc code -> ISO 4217 currency code for Intl.NumberFormat */
export const CC_TO_ISO: Record<string, string> = {
  us: "USD",
  ca: "CAD",
  gb: "GBP",
  de: "EUR",
  au: "AUD",
  jp: "JPY",
  br: "BRL",
  mx: "MXN",
  kr: "KRW",
  in: "INR",
  ch: "CHF",
  nz: "NZD",
  sg: "SGD",
  hk: "HKD",
  no: "NOK",
  th: "THB",
  tw: "TWD",
  za: "ZAR",
};

export function formatPriceByCc(price: number, cc: string): string {
  if (price === 0) return "Free";
  const iso = CC_TO_ISO[cc] ?? "USD";
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: iso,
    }).format(price);
  } catch {
    return `$${price.toFixed(2)}`;
  }
}
