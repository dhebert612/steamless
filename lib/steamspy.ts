/**
 * SteamSpy API for average/median playtime.
 * Rate limit: ~1 request per minute. We cache aggressively.
 * @see https://steamspy.com/api.php
 */

const CACHE_SECONDS = parseInt(
  process.env.STEAMSPY_CACHE_SECONDS ?? "3600",
  10
); // 1 hour default

const cache = new Map<
  number,
  { averageForever: number; medianForever: number; expiresAt: number }
>();

function isCacheValid(entry: { expiresAt: number }): boolean {
  return Date.now() < entry.expiresAt;
}

export interface SteamSpyPlaytime {
  /** Average playtime in minutes (all-time) */
  averageForever: number;
  /** Median playtime in minutes (all-time) */
  medianForever: number;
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
    };

    const avg = data?.average_forever;
    const med = data?.median_forever;
    if (typeof avg !== "number" || typeof med !== "number" || avg < 0 || med < 0) {
      return null;
    }

    // SteamSpy returns playtime in seconds (displayed as "562:52" = minutes:seconds on their site)
    const result: SteamSpyPlaytime = {
      averageForever: Math.round(avg / 60),
      medianForever: Math.round(med / 60),
    };

    cache.set(appId, {
      ...result,
      expiresAt: Date.now() + CACHE_SECONDS * 1000,
    });

    return result;
  } catch (e) {
    console.error("SteamSpy playtime fetch failed:", e);
    return null;
  }
}
