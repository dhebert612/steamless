import { prisma } from './prisma';
import { CC_TO_CURRENCY } from './currency';

const FRANKFURTER_URL = 'https://api.frankfurter.app/latest?from=USD';
const FALLBACK_URL = 'https://open.er-api.com/v6/latest/USD';

/** Fetches rates from Frankfurter + fallback API and stores them. */
export async function fetchAndStoreRates(): Promise<{ date: string; updated: number }> {
  const res = await fetch(FRANKFURTER_URL);
  if (!res.ok) throw new Error(`Frankfurter API error: ${res.status}`);
  const data = (await res.json()) as {
    base: string;
    rates: Record<string, number>;
    date: string;
  };

  const rates = { ...data.rates };
  const isoCodes = [...new Set(Object.values(CC_TO_CURRENCY))];
  const missing = isoCodes.filter((iso) => iso !== 'USD' && rates[iso] == null);

  if (missing.length > 0) {
    try {
      const fallbackRes = await fetch(FALLBACK_URL);
      if (fallbackRes.ok) {
        const fallbackData = (await fallbackRes.json()) as { rates?: Record<string, number> };
        if (fallbackData.rates) {
          for (const iso of missing) {
            if (fallbackData.rates[iso] != null) rates[iso] = fallbackData.rates[iso];
          }
        }
      }
    } catch { /* fallback failed, skip */ }
  }

  let count = 0;
  for (const iso of isoCodes) {
    const rate = iso === 'USD' ? 1 : rates[iso];
    if (rate == null) continue;

    await prisma.currencyRate.upsert({
      where: { code: iso },
      create: { code: iso, rateToUsd: rate },
      update: { rateToUsd: rate },
    });
    count++;
  }

  await prisma.currencyRate.upsert({
    where: { code: 'USD' },
    create: { code: 'USD', rateToUsd: 1 },
    update: { rateToUsd: 1 },
  });

  return { date: data.date, updated: count + 1 };
}

/** Returns all stored rates as { ISO: rate } map. Used by layout for SSR. */
export async function getAllRates(): Promise<Record<string, number>> {
  try {
    const rows = await prisma.currencyRate.findMany();
    const rates: Record<string, number> = {};
    for (const r of rows) {
      rates[r.code] = r.rateToUsd;
    }
    return rates;
  } catch {
    return {};
  }
}

/** Get rate: units of currency per 1 USD. Returns 1 for USD, or null if unknown. */
export async function getRateToUsd(isoCode: string): Promise<number | null> {
  if (isoCode === 'USD') return 1;
  try {
    const row = await prisma.currencyRate.findUnique({
      where: { code: isoCode },
    });
    return row?.rateToUsd ?? null;
  } catch {
    return null;
  }
}

/** Convert amount in local currency to USD. Returns null if rate unknown. */
export async function toUsd(amount: number, isoCode: string): Promise<number | null> {
  const rate = await getRateToUsd(isoCode);
  if (rate == null || rate <= 0) return null;
  return amount / rate;
}

/** Convert amount from one currency to another via USD. Returns null if any rate unknown. */
export async function convertCurrency(
  amount: number,
  fromIso: string,
  toIso: string
): Promise<number | null> {
  if (fromIso === toIso) return amount;
  const fromRate = await getRateToUsd(fromIso);
  const toRate = await getRateToUsd(toIso);
  if (fromRate == null || toRate == null || fromRate <= 0) return null;
  return (amount / fromRate) * toRate;
}
