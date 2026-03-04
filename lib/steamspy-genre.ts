/**
 * SteamSpy API for genre-level playtime aggregation.
 * Fetches games by genre and computes average playtime.
 * @see https://steamspy.com/api.php (request=genre&genre=X)
 *
 * Response shape: { [appid: string]: { average_forever: number, ... } }
 * - Keys are Steam app IDs as strings (e.g. "730", "1172470")
 * - average_forever is playtime in seconds (displayed as "562:52" = minutes:seconds on SteamSpy)
 */

/** SteamSpy genre endpoint returns games keyed by app ID */
interface SteamSpyGenreGame {
  appid: number;
  name: string;
  average_forever?: number;
  median_forever?: number;
  [key: string]: unknown;
}

const CACHE_SECONDS = parseInt(
  process.env.STEAMSPY_GENRE_CACHE_SECONDS ?? "86400",
  10
); // 24 hours default

export interface GenrePlaytimeFull {
  genre: string;
  averagePlaytimeMinutes: number;
  medianPlaytimeMinutes: number;
}

const cacheFull = new Map<
  string,
  { averagePlaytimeMinutes: number; medianPlaytimeMinutes: number; expiresAt: number }
>();

function isCacheValid(entry: { expiresAt: number }): boolean {
  return Date.now() < entry.expiresAt;
}

/** Genres to fetch from SteamSpy (must match SteamSpy's genre names) */
export const STEAMSPY_GENRES = [
  "Action",
  "Adventure",
  "RPG",
  "Strategy",
  "Simulation",
  "Indie",
  "Sports",
  "Massively Multiplayer",
] as const;

export interface GenrePlaytime {
  genre: string;
  averagePlaytimeMinutes: number;
}

/**
 * Fetches average and median playtime for a genre from SteamSpy.
 * SteamSpy returns games with average_forever and median_forever in seconds.
 */
export async function getSteamSpyPlaytimeFullByGenre(
  genre: string
): Promise<GenrePlaytimeFull | null> {
  const key = genre.trim().toLowerCase();
  const cached = cacheFull.get(key);
  if (cached && isCacheValid(cached)) {
    return { genre, ...cached };
  }

  try {
    const res = await fetch(
      `https://steamspy.com/api.php?request=genre&genre=${encodeURIComponent(genre)}`,
      { cache: "no-store" }
    );
    const data = (await res.json()) as Record<string, SteamSpyGenreGame>;

    const avgPlaytimes = Object.values(data)
      .map((g) => g?.average_forever)
      .filter((v): v is number => typeof v === "number" && v > 0);
    const medPlaytimes = Object.values(data)
      .map((g) => g?.median_forever)
      .filter((v): v is number => typeof v === "number" && v > 0);

    if (avgPlaytimes.length === 0 || medPlaytimes.length === 0) return null;

    const sumAvgSeconds = avgPlaytimes.reduce((a, b) => a + b, 0);
    const sumMedSeconds = medPlaytimes.reduce((a, b) => a + b, 0);
    const avgMinutes = Math.round(sumAvgSeconds / avgPlaytimes.length / 60);
    const medMinutes = Math.round(sumMedSeconds / medPlaytimes.length / 60);

    cacheFull.set(key, {
      averagePlaytimeMinutes: avgMinutes,
      medianPlaytimeMinutes: medMinutes,
      expiresAt: Date.now() + CACHE_SECONDS * 1000,
    });

    return { genre, averagePlaytimeMinutes: avgMinutes, medianPlaytimeMinutes: medMinutes };
  } catch (e) {
    console.error("SteamSpy genre fetch failed:", e);
    return null;
  }
}

/**
 * Fetches average playtime for a genre from SteamSpy (legacy, uses full cache).
 */
export async function getSteamSpyPlaytimeByGenre(
  genre: string
): Promise<number | null> {
  const full = await getSteamSpyPlaytimeFullByGenre(genre);
  return full?.averagePlaytimeMinutes ?? null;
}

/**
 * Fetches average and median playtime for multiple genres.
 * Runs sequentially to respect SteamSpy rate limits (~1 req/min).
 */
export async function getSteamSpyPlaytimeFullByGenres(
  genres: readonly string[] = STEAMSPY_GENRES
): Promise<GenrePlaytimeFull[]> {
  const results: GenrePlaytimeFull[] = [];

  for (const genre of genres) {
    const full = await getSteamSpyPlaytimeFullByGenre(genre);
    if (full != null && full.averagePlaytimeMinutes > 0) {
      results.push(full);
    }
    await new Promise((r) => setTimeout(r, 800));
  }

  results.sort((a, b) => b.averagePlaytimeMinutes - a.averagePlaytimeMinutes);
  return results;
}

/**
 * Fetches average playtime for multiple genres (legacy).
 */
export async function getSteamSpyPlaytimeByGenres(
  genres: readonly string[] = STEAMSPY_GENRES
): Promise<GenrePlaytime[]> {
  const full = await getSteamSpyPlaytimeFullByGenres(genres);
  return full.map((f) => ({ genre: f.genre, averagePlaytimeMinutes: f.averagePlaytimeMinutes }));
}
