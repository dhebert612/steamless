/**
 * Steam store region/currency codes + display currencies.
 * Steam codes verified with appdetails API. Display-only use USD + conversion.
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
  { code: "pl", label: "PLN (zł)" },
  { code: "tr", label: "TRY (₺)" },
  { code: "se", label: "SEK (kr)" },
  { code: "dk", label: "DKK (kr)" },
  { code: "hu", label: "HUF (Ft)" },
  { code: "cn", label: "CNY (¥)" },
  { code: "il", label: "ILS (₪)" },
  { code: "ro", label: "RON (lei)" },
  { code: "id", label: "IDR (Rp)" },
  { code: "my", label: "MYR (RM)" },
  { code: "ph", label: "PHP (₱)" },
  { code: "cz", label: "CZK (Kč)" },
  { code: "is", label: "ISK (kr)" },
  { code: "ru", label: "RUB (₽)" },
] as const;

export type CurrencyCode = (typeof CURRENCY_OPTIONS)[number]["code"];

export const VALID_CURRENCIES = new Set<string>(
  CURRENCY_OPTIONS.map((c) => c.code)
);

export const DEFAULT_CURRENCY: CurrencyCode = "us";

export function isValidCurrency(code: string): code is CurrencyCode {
  return VALID_CURRENCIES.has(code);
}

/** Steam region codes that return native prices from appdetails API. */
export const STEAM_NATIVE_CC = new Set([
  "us", "ca", "gb", "de", "au", "jp", "br", "mx", "kr", "in", "ch", "nz",
  "sg", "hk", "no", "th", "tw", "za",   "pl", "tr", "se", "dk", "hu", "cn",
  "il", "ro", "id", "my", "ph", "cz", "ru",
]);

/** Map Steam region code to ISO 4217 currency code. */
export const CC_TO_CURRENCY: Record<string, string> = {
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
  pl: "PLN",
  tr: "TRY",
  se: "SEK",
  dk: "DKK",
  hu: "HUF",
  cn: "CNY",
  il: "ILS",
  ro: "RON",
  id: "IDR",
  my: "MYR",
  ph: "PHP",
  cz: "CZK",
  is: "ISK",
  ru: "RUB",
};

/** Format a price (in dollars) for the given Steam region code. */
export function formatPriceByCc(price: number, cc: string): string {
  if (price === 0) return "Free";
  const currency = CC_TO_CURRENCY[cc] ?? "USD";
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
    }).format(price);
  } catch {
    return `$${price.toFixed(2)}`;
  }
}

/** Format an amount in an ISO 4217 code (e.g. Steam's `price_overview.currency`). */
export function formatPriceByIso(amount: number, iso: string): string {
  if (amount === 0) return "Free";
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: iso,
      currencyDisplay: "narrowSymbol",
    }).format(amount);
  } catch {
    return `${iso} ${amount.toFixed(2)}`;
  }
}
