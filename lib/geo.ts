import { headers } from "next/headers";
import { isValidCurrency, DEFAULT_CURRENCY } from "./currency";
import { COUNTRY_TO_CC } from "./country-currency";

export { countryCodeToCurrency } from "./country-currency";

/**
 * Resolve currency from request headers (Vercel/Cloudflare geo).
 * Returns a valid Steam region code or null if unknown.
 */
export async function getCurrencyFromGeo(): Promise<string | null> {
  const h = await headers();
  const country =
    h.get("x-vercel-ip-country") ??
    h.get("cf-ipcountry") ??
    h.get("x-country-code");

  if (!country || country.length !== 2) return null;

  const lower = country.toLowerCase();
  if (isValidCurrency(lower)) return lower;
  return COUNTRY_TO_CC[lower] ?? null;
}

/**
 * Get default currency: geo first, then fallback.
 */
export async function getDefaultCurrency(): Promise<string> {
  return (await getCurrencyFromGeo()) ?? DEFAULT_CURRENCY;
}
