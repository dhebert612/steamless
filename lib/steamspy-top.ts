/**
 * SteamSpy API for top games (top100owned, top100in2weeks, etc.).
 * Used for value score (hours per dollar) and similar analytics.
 * @see https://steamspy.com/api.php
 */

interface SteamSpyTopGame {
  appid: number;
  name: string;
  price?: number; // cents
  average_forever?: number; // seconds
  owners?: string;
  [key: string]: unknown;
}

const CACHE_SECONDS = parseInt(
  process.env.STEAMSPY_TOP_CACHE_SECONDS ?? "86400",
  10
);

const cache = new Map<
  string,
  { data: ValueScoreGame[]; expiresAt: number }
>();

function isCacheValid(entry: { expiresAt: number }): boolean {
  return Date.now() < entry.expiresAt;
}

export interface ValueScoreGame {
  appId: number;
  name: string;
  priceDollars: number;
  averagePlaytimeMinutes: number;
  /** Hours of playtime per dollar spent */
  hoursPerDollar: number;
}

/**
 * Fetches top 100 games by owners and computes value score (hours per dollar).
 * Excludes free games. Sorted by hoursPerDollar descending.
 */
export async function getTopValueGames(limit = 15): Promise<ValueScoreGame[]> {
  const key = "top100owned";
  const cached = cache.get(key);
  if (cached && isCacheValid(cached)) {
    return cached.data.slice(0, limit);
  }

  try {
    const res = await fetch(
      "https://steamspy.com/api.php?request=top100owned",
      { cache: "no-store" }
    );
    const data = (await res.json()) as Record<string, SteamSpyTopGame>;

    const games: ValueScoreGame[] = [];
    for (const g of Object.values(data)) {
      const priceCents = g?.price ?? 0;
      const avgSeconds = g?.average_forever;
      if (priceCents <= 0 || typeof avgSeconds !== "number" || avgSeconds <= 0)
        continue;

      const priceDollars = priceCents / 100;
      const avgMinutes = avgSeconds / 60;
      const hoursPerDollar = avgMinutes / 60 / priceDollars;

      games.push({
        appId: g.appid,
        name: g.name ?? "Unknown",
        priceDollars,
        averagePlaytimeMinutes: Math.round(avgMinutes),
        hoursPerDollar,
      });
    }

    games.sort((a, b) => b.hoursPerDollar - a.hoursPerDollar);

    cache.set(key, {
      data: games,
      expiresAt: Date.now() + CACHE_SECONDS * 1000,
    });

    return games.slice(0, limit);
  } catch (e) {
    console.error("SteamSpy top100owned fetch failed:", e);
    return [];
  }
}
