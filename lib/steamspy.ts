/**
 * SteamSpy API for average/median playtime.
 * Rate limit: ~1 request per minute. We cache aggressively.
 * @see https://steamspy.com/api.php
 */

const CACHE_SECONDS = parseInt(
  process.env.STEAMSPY_CACHE_SECONDS ?? "86400",
  10
); // 24 hour default

const cache = new Map<
  number,
  SteamSpyPlaytime & { expiresAt: number }
>();

function isCacheValid(entry: { expiresAt: number }): boolean {
  return Date.now() < entry.expiresAt;
}

export interface SteamSpyPlaytime {
  /** Average playtime in minutes (all-time) */
  averageForever: number;
  /** Median playtime in minutes (all-time) */
  medianForever: number;
  /** Average playtime in minutes (last 2 weeks) */
  average2Weeks: number;
  /** Median playtime in minutes (last 2 weeks) */
  median2Weeks: number;
}

/** Returns true if the appId result is already in the in-memory cache. */
export function isSteamSpyPlaytimeCached(appId: number): boolean {
  const entry = cache.get(appId);
  return entry !== undefined && isCacheValid(entry);
}

/**
 * Fetches average and median playtime for a Steam app from SteamSpy.
 * Returns null if unavailable (app not in SteamSpy, API error, etc.).
 */
export async function getSteamSpyPlaytime(
  appId: number
): Promise<SteamSpyPlaytime | null> {
  const cached = cache.get(appId);
  if (cached && isCacheValid(cached)) {
    return cached;
  }

  try {
    const res = await fetch(
      `https://steamspy.com/api.php?request=appdetails&appid=${appId}`,
      { cache: "no-store" }
    );
    const data = (await res.json()) as {
      average_forever?: number;
      median_forever?: number;
      average_2weeks?: number;
      median_2weeks?: number;
    };

    const avg = data?.average_forever;
    const med = data?.median_forever;
    if (typeof avg !== "number" || typeof med !== "number" || avg < 0 || med < 0) {
      return null;
    }

    // SteamSpy appdetails returns playtime in minutes (see live API: e.g. Elden Ring average_forever ~7800 ≈ 130 h).
    const result: SteamSpyPlaytime = {
      averageForever: Math.round(avg),
      medianForever: Math.round(med),
      average2Weeks:
        typeof data.average_2weeks === "number" ? Math.round(data.average_2weeks) : 0,
      median2Weeks:
        typeof data.median_2weeks === "number" ? Math.round(data.median_2weeks) : 0,
    };

    cache.set(appId, { ...result, expiresAt: Date.now() + CACHE_SECONDS * 1000 });

    return result;
  } catch (e) {
    console.error("SteamSpy playtime fetch failed:", e);
    return null;
  }
}
