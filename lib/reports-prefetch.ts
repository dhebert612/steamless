/**
 * Prefetch cache for Reports page data. Fetches chart data in the background
 * so it's ready when the user navigates to /reports.
 */

export interface ReportsPublicCache {
  playtimeData: unknown[];
  genreDistData: unknown[];
  valueData: unknown[];
}

let cache: ReportsPublicCache | null = null;
let prefetchPromise: Promise<ReportsPublicCache | null> | null = null;

export function getReportsPublicCache(): ReportsPublicCache | null {
  return cache;
}

export function isReportsPublicCached(): boolean {
  return cache !== null;
}

/** Clears the cache (e.g. for tests). */
export function clearReportsPublicCache(): void {
  cache = null;
  prefetchPromise = null;
}

/**
 * Prefetch Reports page data (playtime, genre distribution, value score).
 * Safe to call multiple times; subsequent calls return the same promise.
 */
export function prefetchReportsPublic(): Promise<ReportsPublicCache | null> {
  if (cache) return Promise.resolve(cache);
  if (prefetchPromise) return prefetchPromise;

  prefetchPromise = (async () => {
    try {
      const [playtimeRes, genreRes, valueRes] = await Promise.all([
        fetch("/api/compare/playtime-by-genre"),
        fetch("/api/compare/genre-distribution"),
        fetch("/api/compare/value-score"),
      ]);

      if (!playtimeRes.ok || !genreRes.ok || !valueRes.ok) return null;

      const [playtimeJson, genreJson, valueJson] = await Promise.all([
        playtimeRes.json(),
        genreRes.json(),
        valueRes.json(),
      ]);

      cache = {
        playtimeData: Array.isArray(playtimeJson) ? playtimeJson : [],
        genreDistData: Array.isArray(genreJson) ? genreJson : [],
        valueData: Array.isArray(valueJson) ? valueJson : [],
      };
      return cache;
    } catch {
      return null;
    }
  })();

  return prefetchPromise;
}
