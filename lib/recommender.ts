/**
 * Game Recommendation Engine — Weighted Tag Scoring
 *
 * Content-based filtering that builds a user taste profile from three signals:
 *   1. Steam library playtime (30% base weight — what they actually play)
 *   2. Quiz answers (50% base weight — explicit preferences)
 *   3. Platform activity (20% base weight — thumbs up/down reviews on the platform)
 *
 * Each signal produces a tag→weight map. These are merged with dynamic weighting,
 * then scored against every game in the DB. No pre-computation needed.
 */

import { getSteamOwnedGames, type SteamOwnedGame } from "./steam-api";
import { getSteamHeaderImageUrl } from "./game-data";
import {
  getGenresForGames,
  getQuizAnswer,
  getReviewByUserId,
  getCandidateGames,
} from "./crud";

// ─────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────

export interface TagProfile {
  genres: Map<string, number>;
  categories: Map<string, number>;
  developers: Map<string, number>;
  publishers: Map<string, number>;
}

export interface RecommendationResult {
  gameId: number;
  gameName: string;
  score: number;
  matchPercent: number;
  reasons: string[];
  imageUrl: string;
  price: number;
}

export interface QuizAnswers {
  genres: string[];
  priceRange: string;
  playStyle: string;
  sessionLength: string;
}

// ─────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────

/** Parse a JSON array or comma-separated string into string[]. */
function parseStringArray(value: string): string[] {
  const trimmed = value?.trim();
  if (!trimmed) return [];
  try {
    const parsed = JSON.parse(trimmed) as unknown;
    return Array.isArray(parsed) ? parsed.map((s) => String(s).trim()) : [];
  } catch {
    return trimmed.split(",").map((s) => s.trim()).filter(Boolean);
  }
}

/** Create an empty TagProfile. */
function emptyProfile(): TagProfile {
  return {
    genres: new Map(),
    categories: new Map(),
    developers: new Map(),
    publishers: new Map(),
  };
}

/** Normalize a map so the maximum value is 1.0. */
function normalizeMap(map: Map<string, number>): Map<string, number> {
  if (map.size === 0) return map;
  const max = Math.max(...map.values());
  if (max <= 0) return new Map();
  const result = new Map<string, number>();
  for (const [key, val] of map) {
    result.set(key, val / max);
  }
  return result;
}

/** Add value to a map key, accumulating. */
function addToMap(map: Map<string, number>, key: string, value: number) {
  map.set(key, (map.get(key) ?? 0) + value);
}

// ─────────────────────────────────────────────────────────────
// SIGNAL 1: STEAM LIBRARY PROFILE
// ─────────────────────────────────────────────────────────────

/**
 * Build a tag profile from the user's Steam library.
 * Cross-references owned games with our DB to get genres,
 * then weights each genre by playtime (more hours = stronger signal).
 *
 * Reuses: getSteamOwnedGames (steam-api.ts), getGenresForGames (crud.ts)
 * Pattern from: app/api/compare/my-playtime-by-genre/route.ts
 */
export async function buildSteamProfile(
  steamId: string
): Promise<{ profile: TagProfile; ownedAppIds: Set<number>; steamGames: SteamOwnedGame[] } | null> {
  const ownedGames = await getSteamOwnedGames(steamId);
  if (!ownedGames || ownedGames.length === 0) return null;

  // Only consider games with playtime
  const playedGames = ownedGames.filter((g) => g.playtime_forever > 0);
  const allAppIds = ownedGames.map((g) => g.appid);
  const ownedAppIds = new Set(allAppIds);

  if (playedGames.length === 0) return { profile: emptyProfile(), ownedAppIds, steamGames: ownedGames };

  // Cross-reference with our DB to get genre data
  const genreMap = await getGenresForGames(playedGames.map((g) => g.appid));

  const profile = emptyProfile();

  // Distribute playtime across genres
  for (const game of playedGames) {
    const genres = genreMap.get(game.appid);
    if (!genres) continue;
    for (const genre of genres) {
      addToMap(profile.genres, genre, game.playtime_forever);
    }
  }

  // Normalize so top genre = 1.0
  profile.genres = normalizeMap(profile.genres);

  return { profile, ownedAppIds, steamGames: ownedGames };
}

// ─────────────────────────────────────────────────────────────
// SIGNAL 2: QUIZ PROFILE
// ─────────────────────────────────────────────────────────────

/**
 * Build a tag profile from quiz answers.
 * Selected genres get weight 1.0; play style maps to category weights.
 */
export function buildQuizProfile(quiz: QuizAnswers): TagProfile {
  const profile = emptyProfile();

  // Each selected genre → weight 1.0
  for (const genre of quiz.genres) {
    profile.genres.set(genre, 1.0);
  }

  // Map play style to category weights
  switch (quiz.playStyle) {
    case "solo":
      profile.categories.set("Single-player", 1.0);
      break;
    case "coop":
      profile.categories.set("Co-op", 1.0);
      break;
    case "competitive":
      profile.categories.set("Multiplayer", 1.0);
      break;
    // "any" → no category preference
  }

  return profile;
}

// ─────────────────────────────────────────────────────────────
// SIGNAL 3: PLATFORM ACTIVITY PROFILE
// ─────────────────────────────────────────────────────────────

/**
 * Build a tag profile from the user's thumbs up/down reviews on the platform.
 * Thumbs up boosts genres (+1.0); thumbs down reduces them (-0.5).
 *
 * Reuses: getReviewByUserId (crud.ts)
 */
export async function buildActivityProfile(userId: number): Promise<TagProfile | null> {
  const reviews = await getReviewByUserId(userId);

  if (reviews.length === 0) return null;

  const gameIds = reviews.map((r) => r.GameId);
  const genreMap = await getGenresForGames(gameIds);

  const profile = emptyProfile();

  // Thumbs up = +1.0 per genre, thumbs down = -0.5 per genre
  for (const review of reviews) {
    const genres = genreMap.get(review.GameId);
    if (!genres) continue;
    const weight = review.review ? 1.0 : -0.5;
    for (const genre of genres) {
      addToMap(profile.genres, genre, weight);
    }
  }

  // Normalize so the highest positive genre = 1.0
  profile.genres = normalizeMap(profile.genres);

  return profile;
}

// ─────────────────────────────────────────────────────────────
// PROFILE MERGING
// ─────────────────────────────────────────────────────────────

/**
 * Merge multiple tag profiles with weighted averaging.
 * Weights are redistributed dynamically based on which signals are available.
 */
export function mergeProfiles(
  profiles: { profile: TagProfile; weight: number }[]
): TagProfile {
  // Filter out empty/null and redistribute weights
  const available = profiles.filter(
    (p) => p.profile.genres.size > 0 || p.profile.categories.size > 0
  );

  if (available.length === 0) return emptyProfile();

  // Redistribute weights so they sum to 1.0
  const totalWeight = available.reduce((sum, p) => sum + p.weight, 0);
  const merged = emptyProfile();

  for (const { profile, weight } of available) {
    const normalizedWeight = weight / totalWeight;

    // Merge each dimension
    for (const [key, val] of profile.genres) {
      addToMap(merged.genres, key, val * normalizedWeight);
    }
    for (const [key, val] of profile.categories) {
      addToMap(merged.categories, key, val * normalizedWeight);
    }
    for (const [key, val] of profile.developers) {
      addToMap(merged.developers, key, val * normalizedWeight);
    }
    for (const [key, val] of profile.publishers) {
      addToMap(merged.publishers, key, val * normalizedWeight);
    }
  }

  return merged;
}

// ─────────────────────────────────────────────────────────────
// GAME SCORING
// ─────────────────────────────────────────────────────────────

/** Scoring weights — aligned with getSimilarGames in game-data.ts */
const GENRE_WEIGHT = 3;
const CATEGORY_WEIGHT = 2;
const DEVELOPER_WEIGHT = 1;
const PUBLISHER_WEIGHT = 1;

/**
 * Score a single game against the user's merged profile.
 * Returns the raw score and human-readable reasons.
 */
export function scoreGame(
  game: { genres: string; categories: string; publisher: string; developers: string; price: unknown },
  userProfile: TagProfile,
  quizAnswers?: QuizAnswers | null
): { score: number; reasons: string[] } {
  const genres = parseStringArray(game.genres);
  const categories = parseStringArray(game.categories);
  const developers = parseStringArray(game.developers);
  const publisher = game.publisher?.trim() || "";

  let score = 0;
  const reasons: string[] = [];

  // Genre matches (strongest signal)
  for (const genre of genres) {
    const weight = userProfile.genres.get(genre);
    if (weight && weight > 0) {
      score += weight * GENRE_WEIGHT;
      reasons.push(`Matches your taste in ${genre} games`);
    }
  }

  // Category matches
  for (const cat of categories) {
    const weight = userProfile.categories.get(cat);
    if (weight && weight > 0) {
      score += weight * CATEGORY_WEIGHT;
      reasons.push(`Fits your ${cat} preference`);
    }
  }

  // Developer matches
  for (const dev of developers) {
    const weight = userProfile.developers.get(dev);
    if (weight && weight > 0) {
      score += weight * DEVELOPER_WEIGHT;
      reasons.push(`Made by ${dev}, a studio you enjoy`);
    }
  }

  // Publisher match
  if (publisher) {
    const weight = userProfile.publishers.get(publisher);
    if (weight && weight > 0) {
      score += weight * PUBLISHER_WEIGHT;
      reasons.push(`Published by ${publisher}`);
    }
  }

  // Soft price factor from quiz
  if (quizAnswers && quizAnswers.priceRange !== "any") {
    const price = Number(game.price) || 0;
    const priceFactor = getPriceFactor(price, quizAnswers.priceRange);
    if (priceFactor < 1.0) {
      score *= priceFactor;
      // Don't add a reason for price penalty — it's a soft filter
    } else if (price === 0) {
      reasons.push("Free to play");
    }
  }

  // Soft session length bonus from quiz
  if (quizAnswers && quizAnswers.sessionLength !== "any") {
    const bonus = getSessionBonus(genres, quizAnswers.sessionLength);
    score += bonus;
  }

  // Deduplicate reasons (a game might match multiple genre signals)
  const uniqueReasons = [...new Set(reasons)];

  return { score, reasons: uniqueReasons.slice(0, 3) };
}

/**
 * Soft price multiplier — games outside the user's budget get
 * a reduced score but aren't excluded entirely.
 */
function getPriceFactor(price: number, priceRange: string): number {
  const thresholds: Record<string, number> = {
    free: 0,
    under10: 10,
    under30: 30,
    under60: 60,
  };
  const max = thresholds[priceRange];
  if (max === undefined) return 1.0; // "any" or unknown
  if (max === 0) return price === 0 ? 1.0 : 0.5;
  if (price <= max) return 1.0;
  if (price <= max * 2) return 0.7;
  return 0.4;
}

/**
 * Small score bonus based on session length preference.
 * "quick" → boost Casual/Puzzle. "long" → boost RPG/Strategy.
 */
function getSessionBonus(genres: string[], sessionLength: string): number {
  const genreSet = new Set(genres.map((g) => g.toLowerCase()));
  switch (sessionLength) {
    case "quick":
      if (genreSet.has("casual") || genreSet.has("puzzle")) return 0.3;
      break;
    case "long":
      if (genreSet.has("rpg") || genreSet.has("strategy") || genreSet.has("simulation"))
        return 0.3;
      break;
    case "medium":
      // Small boost for action/adventure — typical medium-session games
      if (genreSet.has("action") || genreSet.has("adventure")) return 0.15;
      break;
  }
  return 0;
}

// ─────────────────────────────────────────────────────────────
// DB PRE-FILTER HELPERS
// ─────────────────────────────────────────────────────────────

/** Extract the highest-weighted tags from a merged profile for DB filtering. */
function getTopTags(
  profile: TagProfile,
  topN = 10
): { genres: string[]; categories: string[]; developers: string[] } {
  const top = (map: Map<string, number>) =>
    [...map.entries()]
      .filter(([, w]) => w > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, topN)
      .map(([key]) => key);

  return {
    genres: top(profile.genres),
    categories: top(profile.categories),
    developers: top(profile.developers),
  };
}

/** Convert quiz price preference to a relaxed DB ceiling (2x to keep borderline games for soft penalty). */
function priceRangeToCeiling(priceRange: string): number | undefined {
  const map: Record<string, number> = {
    under10: 20,
    under30: 60,
    under60: 120,
  };
  return map[priceRange]; // "free" and "any" return undefined
}

// ─────────────────────────────────────────────────────────────
// MAIN ENTRY POINT
// ─────────────────────────────────────────────────────────────

/**
 * Get personalized game recommendations for a user.
 *
 * Builds taste profiles from all available signals (Steam, quiz, activity),
 * merges them with dynamic weighting, scores every game in the DB,
 * and returns the top matches with explanations.
 */
export interface RecommendationResponse {
  recommendations: RecommendationResult[];
  signals: {
    hasSteam: boolean;
    hasQuiz: boolean;
    hasActivity: boolean;
  };
}

export async function getRecommendations(params: {
  steamId?: string;
  userId: number;
  limit?: number;
}): Promise<RecommendationResponse> {
  const { steamId, userId, limit = 10 } = params;

  // Build all signal profiles in parallel
  // User-specific data is always fetched fresh (never cached) so quiz/review
  // changes are reflected immediately.
  const [steamResult, quizAnswers, activityProfile] = await Promise.all([
    steamId ? buildSteamProfile(steamId) : Promise.resolve(null),
    getQuizAnswer(userId),
    buildActivityProfile(userId),
  ]);

  const steamProfile = steamResult?.profile ?? null;
  const ownedAppIds = steamResult?.ownedAppIds ?? new Set<number>();
  const steamGames = steamResult?.steamGames ?? [];

  // Derive signal metadata here so the route doesn't need separate queries
  const signals = {
    hasSteam: !!steamId,
    hasQuiz: !!quizAnswers,
    hasActivity: (activityProfile?.genres.size ?? 0) > 0,
  };

  // Build quiz profile if quiz was taken
  const quizProfile = quizAnswers ? buildQuizProfile(quizAnswers) : null;

  // Collect available profiles with their base weights
  const profiles: { profile: TagProfile; weight: number }[] = [];
  if (steamProfile && steamProfile.genres.size > 0) {
    profiles.push({ profile: steamProfile, weight: 0.30 });
  }
  if (quizProfile) {
    profiles.push({ profile: quizProfile, weight: 0.50 });
  }
  if (activityProfile && activityProfile.genres.size > 0) {
    profiles.push({ profile: activityProfile, weight: 0.20 });
  }

  // No signals at all → return empty (frontend shows "take the quiz" prompt)
  if (profiles.length === 0) return { recommendations: [], signals };

  // Merge all profiles (weights are automatically redistributed)
  const userProfile = mergeProfiles(profiles);

  // Pre-filter candidates at the DB level instead of loading all 122K games
  const topTags = getTopTags(userProfile);

  const priceMax = quizAnswers
    ? priceRangeToCeiling(quizAnswers.priceRange)
    : undefined;

  // Exclude owned games at DB level (guard for MSSQL param limit of ~2100)
  const excludeIdArray = [...ownedAppIds];
  const dbExcludeIds = excludeIdArray.length <= 1500 ? excludeIdArray : undefined;

  let candidates = await getCandidateGames({
    genres: topTags.genres,
    categories: topTags.categories.length > 0 ? topTags.categories : undefined,
    developers: topTags.developers.length > 0 ? topTags.developers : undefined,
    priceMax,
    excludeIds: dbExcludeIds,
  });

  // Fallback: if too few candidates, widen to genres-only filter
  if (candidates.length < 50 && topTags.genres.length > 0) {
    candidates = await getCandidateGames({
      genres: topTags.genres,
      excludeIds: dbExcludeIds,
    });
  }

  // Score candidates (same logic, just fewer games to process)
  const scored: {
    game: typeof candidates[0];
    score: number;
    reasons: string[];
  }[] = [];

  for (const game of candidates) {
    // Always filter owned games in JS as a safety net (DB may have already filtered,
    // but this is essentially free for ~2K candidates)
    if (ownedAppIds.has(game.id)) continue;

    const { score, reasons } = scoreGame(game, userProfile, quizAnswers);

    // Only include games with a positive score
    if (score > 0) {
      scored.push({ game, score, reasons });
    }
  }

  // Sort by score descending
  scored.sort((a, b) => b.score - a.score);

  // Take top N
  const topN = scored.slice(0, limit);

  // Normalize scores to 0-100% match
  const maxScore = topN.length > 0 ? topN[0].score : 1;

  // Build final results
  const recommendations: RecommendationResult[] = topN.map(({ game, score, reasons }) => {
    // Clamp to 1-99% (never show 0% or 100%)
    const rawPercent = Math.round((score / maxScore) * 100);
    const matchPercent = Math.max(1, Math.min(99, rawPercent));

    // Add playtime context to reasons if we have Steam data
    const enrichedReasons = enrichReasonsWithPlaytime(reasons, steamGames, game.genres);

    return {
      gameId: game.id,
      gameName: game.name,
      score,
      matchPercent,
      reasons: enrichedReasons,
      imageUrl: getSteamHeaderImageUrl(game.id),
      price: Number(game.price) || 0,
    };
  });

  return { recommendations, signals };
}

/**
 * Enrich generic reasons with playtime data from Steam library.
 * e.g., "Matches your taste in RPG games" → "Matches your taste in RPG games (200hrs played)"
 */
function enrichReasonsWithPlaytime(
  reasons: string[],
  steamGames: SteamOwnedGame[],
  gameGenres: string
): string[] {
  if (steamGames.length === 0) return reasons;

  // Build a quick genre→total playtime map from the user's library
  // (we don't have per-genre playtime here, but we can note total hours)
  const totalPlaytime = steamGames.reduce((sum, g) => sum + g.playtime_forever, 0);
  const totalHours = Math.round(totalPlaytime / 60);

  return reasons.map((reason) => {
    // For genre-match reasons, add context about how much they play
    if (reason.startsWith("Matches your taste in") && totalHours > 0) {
      const genre = reason.replace("Matches your taste in ", "").replace(" games", "");
      return `Matches your taste in ${genre} games (${totalHours}hrs across your library)`;
    }
    return reason;
  });
}
