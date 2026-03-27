import { getSteamFriendList, getSteamOwnedGames } from "./steam-api";
import { getGenresAndCategoriesForGames } from "./crud";
import { BROAD_STEAM_GENRES } from "./game-data";
import type { FriendPredictionResult } from "./game-types";

/** Process at most this many friends to keep response times reasonable. */
const MAX_FRIENDS = 40;

/** Only count games with at least this many minutes played when building the prediction. */
const MIN_PLAYTIME_FOR_PREDICTION = 60;

function normalizeGenre(g: string): string {
  return g.toLowerCase().trim();
}

/**
 * Steam store "features" shared by most games — matching on these alone links RPGs to
 * unrelated multiplayer titles and skews medians (e.g. hundreds of hours vs tens).
 */
const ULTRA_BROAD_STEAM_FEATURES = new Set(
  [
    "single-player",
    "single player",
    "multi-player",
    "multiplayer",
    "co-op",
    "cooperative",
    "online co-op",
    "lan co-op",
    "online pvp",
    "lan pvp",
    "pvp",
    "cross-platform multiplayer",
    "shared/split screen",
    "shared/split screen co-op",
    "steam achievements",
    "steam cloud",
    "steam trading cards",
    "full controller support",
    "partial controller support",
    "remote play on phone",
    "remote play on tablet",
    "remote play together",
    "family sharing",
    "stats",
    "captions available",
    "steam turn notifications",
    "includes level editor",
  ].map((s) => s.toLowerCase())
);

function labelSet(genres: string[], categories: string[]): Set<string> {
  return new Set(
    [...genres, ...categories].map((s) => normalizeGenre(s)).filter(Boolean)
  );
}

function specificTargetLabels(all: Set<string>): Set<string> {
  const out = new Set<string>();
  for (const l of all) {
    if (BROAD_STEAM_GENRES.has(l) || ULTRA_BROAD_STEAM_FEATURES.has(l)) continue;
    out.add(l);
  }
  return out;
}

function intersectionSize(a: Set<string>, b: Set<string>): number {
  let n = 0;
  for (const x of a) {
    if (b.has(x)) n++;
  }
  return n;
}

/** How many Steam "primary" genres on the target are also in BROAD_STEAM_GENRES. */
function targetBroadGenreCount(targetAll: Set<string>): number {
  let n = 0;
  for (const g of BROAD_STEAM_GENRES) {
    if (targetAll.has(g)) n++;
  }
  return n;
}

/** Overlap count on broad genres only (Action+RPG both matching is a stronger signal than RPG alone). */
function broadGenreOverlapCount(
  targetAll: Set<string>,
  candidateAll: Set<string>
): number {
  let n = 0;
  for (const g of BROAD_STEAM_GENRES) {
    if (targetAll.has(g) && candidateAll.has(g)) n++;
  }
  return n;
}

/**
 * Drop weak matches like "RPG + Single-player" linking Elden Ring to Stardew or arena shooters.
 * If the target lists 2+ broad genres, require either both to overlap or strong tag overlap (e.g.
 * Souls-like + RPG), aligned with how {@link getSimilarGames} avoids broad-only similarity.
 */
function candidateStrongEnoughForPrediction(
  targetAll: Set<string>,
  candidateAll: Set<string>
): boolean {
  const tb = targetBroadGenreCount(targetAll);
  if (tb < 2) return true;
  const bo = broadGenreOverlapCount(targetAll, candidateAll);
  if (bo >= 2) return true;
  const str = matchStrength(targetAll, candidateAll);
  return str >= 4;
}

/** Per-candidate overlap strength for weighting playtime (stronger tag overlap = more influence). */
function matchStrength(
  targetAll: Set<string>,
  candidateAll: Set<string>
): number {
  const specific = specificTargetLabels(targetAll);
  let s = 0;
  for (const l of targetAll) {
    if (!candidateAll.has(l)) continue;
    if (specific.has(l)) s += 3;
    else if (BROAD_STEAM_GENRES.has(l)) s += 1.25;
    else if (ULTRA_BROAD_STEAM_FEATURES.has(l)) s += 0.35;
  }
  return s;
}

function weightedMedian(items: { v: number; w: number }[]): number {
  if (items.length === 0) return 0;
  const totalW = items.reduce((acc, it) => acc + it.w, 0);
  if (totalW <= 0) return median(items.map((it) => it.v));
  const sorted = [...items].sort((a, b) => a.v - b.v);
  const half = totalW / 2;
  let acc = 0;
  for (const it of sorted) {
    acc += it.w;
    if (acc >= half) return it.v;
  }
  return sorted[sorted.length - 1].v;
}

/**
 * When the target only has broad genres + generic features, require at least two
 * overlapping labels so "Action" alone cannot anchor the prediction.
 * When there is at least one specific label (e.g. "Massively Multiplayer"), require
 * one overlap on that set.
 */
function candidateMatchesTarget(
  targetAll: Set<string>,
  candidateAll: Set<string>
): boolean {
  if (targetAll.size === 0) return false;
  const specific = specificTargetLabels(targetAll);
  if (specific.size >= 1) {
    return intersectionSize(specific, candidateAll) >= 1;
  }
  const need = Math.min(2, targetAll.size);
  return intersectionSize(targetAll, candidateAll) >= need;
}

/** Median is far more robust than mean for playtime data, which has extreme outliers. */
function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? Math.round((sorted[mid - 1] + sorted[mid]) / 2)
    : sorted[mid];
}

/**
 * For each friend in the logged-in user's Steam friends list:
 *  1. Fetches their owned games (playtime + appid).
 *  2. Cross-references with our DB to find genre-matching games.
 *  3. Weighted median playtime of matching catalog games (weights by tag overlap) from their
 *     Steam library only — no global or SteamSpy averages. No prediction when the library is
 *     private or there are zero matches.
 *  4. Records their actual playtime for the target game.
 *
 * Returns all friends sorted:
 *  1. Played + has prediction → by exceedance % desc (highest first), then personaName asc
 *  2. Played but no prediction possible
 *  3. Owns game but 0 playtime
 *  4. Doesn't own game
 *  5. Private / unavailable profiles
 */
export async function getFriendsPredictions(
  steamId: string,
  appId: number,
  targetGenres: string[],
  targetCategories: string[] = []
): Promise<FriendPredictionResult[]> {
  const friends = await getSteamFriendList(steamId);
  if (!friends || friends.length === 0) return [];

  const toProcess = friends.slice(0, MAX_FRIENDS);
  const targetLabelSet = labelSet(targetGenres, targetCategories);

  // Phase 1: fetch owned games for all friends in parallel
  const friendGamesData = await Promise.all(
    toProcess.map(async (friend) => ({
      friend,
      ownedGames: await getSteamOwnedGames(friend.steamid),
    }))
  );

  // Phase 2: one DB call to get genres for all unique played game IDs
  const allPlayedIds = new Set<number>();
  for (const { ownedGames } of friendGamesData) {
    if (!ownedGames) continue;
    for (const g of ownedGames) {
      if (g.playtime_forever >= MIN_PLAYTIME_FOR_PREDICTION && g.appid !== appId) {
        allPlayedIds.add(g.appid);
      }
    }
  }
  const metaMap = await getGenresAndCategoriesForGames([...allPlayedIds]);

  // Phase 3: compute predictions using the shared genre map
  const results: FriendPredictionResult[] = friendGamesData.map(({ friend, ownedGames }) => {
    if (!ownedGames) {
      return {
        steamId: friend.steamid,
        personaName: friend.personaname ?? "Unknown",
        avatarUrl: friend.avatarfull || undefined,
        isPrivate: true,
        predictedMinutes: null,
        actualMinutes: null,
        ownsGame: false,
        exceedancePercent: null,
        genreMatchCount: 0,
      };
    }

    const targetGame = ownedGames.find((g) => g.appid === appId);
    const actualMinutes = targetGame?.playtime_forever ?? null;
    const ownsGame = targetGame != null;

    // Find genre-matching games with meaningful playtime (weighted by overlap strength)
    const weightedPlaytimes: { v: number; w: number }[] = [];
    for (const g of ownedGames) {
      if (g.appid === appId) continue;
      if (g.playtime_forever < MIN_PLAYTIME_FOR_PREDICTION) continue;
      const meta = metaMap.get(g.appid);
      if (!meta) continue;
      const candidateLabels = labelSet(meta.genres, meta.categories);
      if (!candidateMatchesTarget(targetLabelSet, candidateLabels)) continue;
      if (!candidateStrongEnoughForPrediction(targetLabelSet, candidateLabels)) continue;
      const strength = matchStrength(targetLabelSet, candidateLabels);
      weightedPlaytimes.push({
        v: g.playtime_forever,
        w: Math.max(1, strength),
      });
    }

    const genreMatchCount = weightedPlaytimes.length;
    const predictedMinutes: number | null =
      genreMatchCount > 0
        ? Math.max(1, Math.round(weightedMedian(weightedPlaytimes)))
        : null;

    const exceedancePercent =
      actualMinutes != null &&
      actualMinutes > 0 &&
      predictedMinutes != null &&
      predictedMinutes > 0
        ? Math.round(((actualMinutes - predictedMinutes) / predictedMinutes) * 100)
        : null;

    return {
      steamId: friend.steamid,
      personaName: friend.personaname ?? "Unknown",
      avatarUrl: friend.avatarfull || undefined,
      isPrivate: false,
      predictedMinutes,
      actualMinutes,
      ownsGame,
      exceedancePercent,
      genreMatchCount,
    };
  });

  // Sort
  results.sort((a, b) => {
    // Group 1: played + prediction → sort by exceedance desc, then name
    if (a.exceedancePercent != null && b.exceedancePercent != null) {
      const byEx = b.exceedancePercent - a.exceedancePercent;
      if (byEx !== 0) return byEx;
      return a.personaName.localeCompare(b.personaName);
    }
    if (a.exceedancePercent != null) return -1;
    if (b.exceedancePercent != null) return 1;

    // Group 2: played but no prediction
    const aPlayed = (a.actualMinutes ?? 0) > 0;
    const bPlayed = (b.actualMinutes ?? 0) > 0;
    if (aPlayed && !bPlayed) return -1;
    if (!aPlayed && bPlayed) return 1;

    // Group 3: owns but not played
    if (a.ownsGame && !b.ownsGame) return -1;
    if (!a.ownsGame && b.ownsGame) return 1;

    return a.personaName.localeCompare(b.personaName);
  });

  return results;
}
