/**
 * Unit tests for the Recommendation Engine (lib/recommender.ts)
 *
 * WHAT THESE TESTS COVER:
 * These are unit tests for the recommendation algorithm's pure logic:
 * - Profile building from each signal source (Steam, Quiz, Activity)
 * - Profile merging with dynamic weight redistribution
 * - Game scoring with tag-weight matching
 * - End-to-end recommendation pipeline (build → merge → score → rank)
 *
 * WHY WE MOCK EXTERNAL DEPENDENCIES:
 * The recommender depends on external I/O (Steam API, database via crud.ts).
 * We mock these to isolate the algorithm logic so we can:
 *   1. Test scoring math with known inputs/outputs (deterministic)
 *   2. Test edge cases (no games, no playtime, negative reviews) without real data
 *   3. Run fast without network or DB connections
 *
 * WHAT THESE TESTS DO NOT COVER:
 * - Whether Prisma queries in crud.ts actually return correct data from the DB
 * - Whether the Steam API client correctly parses real API responses
 * - Whether the full stack (API route → recommender → DB) works end-to-end
 * Those are covered by the CRUD integration tests (lib/crud.quiz.test.ts)
 * and can be verified manually via the /recommendations page.
 */

import {
  buildSteamProfile,
  buildQuizProfile,
  buildActivityProfile,
  mergeProfiles,
  scoreGame,
  getRecommendations,
  clearGameCache,
  type TagProfile,
  type QuizAnswers,
} from "./recommender";

// ── Mock Setup ──
// We mock the three modules the recommender imports data from.
// This lets us control exactly what "the DB" and "Steam API" return,
// so we can test the algorithm's behavior with known inputs.

jest.mock("./steam-api", () => ({
  getSteamOwnedGames: jest.fn(),
}));

jest.mock("./game-data", () => ({
  getSteamHeaderImageUrl: jest.fn((id: number) => `https://cdn.steam/apps/${id}/header.jpg`),
}));

jest.mock("./crud", () => ({
  getGenresForGames: jest.fn(),
  getQuizAnswer: jest.fn(),
  getReviewByUserId: jest.fn(),
  getAllGamesForScoring: jest.fn(),
}));

import { getSteamOwnedGames } from "./steam-api";
import {
  getGenresForGames,
  getQuizAnswer,
  getReviewByUserId,
  getAllGamesForScoring,
} from "./crud";

const mockGetSteamOwnedGames = getSteamOwnedGames as jest.Mock;
const mockGetGenresForGames = getGenresForGames as jest.Mock;
const mockGetQuizAnswer = getQuizAnswer as jest.Mock;
const mockGetReviewByUserId = getReviewByUserId as jest.Mock;
const mockGetAllGamesForScoring = getAllGamesForScoring as jest.Mock;

// Reset all mocks and cached state between tests so no state leaks
beforeEach(() => {
  jest.clearAllMocks();
  clearGameCache();
});

// ─────────────────────────────────────────────────────────────
// SIGNAL 1: Steam Library Profile Builder
// Tests that playtime data is correctly converted into genre weights.
// The algorithm should weight genres proportionally to hours played
// and normalize so the most-played genre = 1.0.
// ─────────────────────────────────────────────────────────────

describe("buildSteamProfile", () => {
  // Edge case: Steam API returns empty library → no profile can be built
  it("returns null when user has no owned games", async () => {
    mockGetSteamOwnedGames.mockResolvedValue([]);
    const result = await buildSteamProfile("12345");
    expect(result).toBeNull();
  });

  // Edge case: Steam API fails or user has private profile → returns null
  it("returns null when getSteamOwnedGames returns null", async () => {
    mockGetSteamOwnedGames.mockResolvedValue(null);
    const result = await buildSteamProfile("12345");
    expect(result).toBeNull();
  });

  // Edge case: User owns games but never played any → empty genre map
  // but we still need the owned IDs to exclude from recommendations
  it("returns empty genre profile when no games have playtime", async () => {
    mockGetSteamOwnedGames.mockResolvedValue([
      { appid: 1, name: "Game A", playtime_forever: 0 },
    ]);
    const result = await buildSteamProfile("12345");
    expect(result).not.toBeNull();
    expect(result!.profile.genres.size).toBe(0);
    // Even unplayed games should be tracked so we don't recommend them
    expect(result!.ownedAppIds.has(1)).toBe(true);
  });

  // Core algorithm test: playtime distribution and normalization
  // User played RPG for 600min and Action for 300min
  // → RPG should get weight 1.0 (max), Action should get 0.5 (300/600)
  it("weights genres by playtime and normalizes to 0-1", async () => {
    mockGetSteamOwnedGames.mockResolvedValue([
      { appid: 1, name: "RPG Game", playtime_forever: 600 },
      { appid: 2, name: "Action Game", playtime_forever: 300 },
    ]);
    mockGetGenresForGames.mockResolvedValue(
      new Map([
        [1, ["RPG"]],
        [2, ["Action"]],
      ])
    );

    const result = await buildSteamProfile("12345");
    expect(result).not.toBeNull();
    expect(result!.profile.genres.get("RPG")).toBe(1.0);
    expect(result!.profile.genres.get("Action")).toBe(0.5);
  });

  // Verify that ALL owned game IDs are tracked (played + unplayed)
  // so getRecommendations can filter them out of results
  it("tracks all owned app IDs including unplayed", async () => {
    mockGetSteamOwnedGames.mockResolvedValue([
      { appid: 1, name: "Played", playtime_forever: 100 },
      { appid: 2, name: "Unplayed", playtime_forever: 0 },
    ]);
    mockGetGenresForGames.mockResolvedValue(new Map([[1, ["Action"]]]));

    const result = await buildSteamProfile("12345");
    expect(result!.ownedAppIds.has(1)).toBe(true);
    expect(result!.ownedAppIds.has(2)).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────
// SIGNAL 2: Quiz Profile Builder
// Tests that quiz answers are correctly mapped to tag weights.
// This is a pure function (no async, no mocks needed) — it transforms
// quiz answers into a TagProfile with genre and category weights.
// ─────────────────────────────────────────────────────────────

describe("buildQuizProfile", () => {
  // Each genre the user selects should get a full 1.0 weight
  // (they explicitly chose it, so it's a strong signal)
  it("sets selected genres to weight 1.0", () => {
    const quiz: QuizAnswers = {
      genres: ["RPG", "Action"],
      priceRange: "any",
      playStyle: "any",
      sessionLength: "any",
    };
    const profile = buildQuizProfile(quiz);
    expect(profile.genres.get("RPG")).toBe(1.0);
    expect(profile.genres.get("Action")).toBe(1.0);
    expect(profile.genres.size).toBe(2);
  });

  // Play style → category mapping tests
  // These verify the mapping from user-friendly quiz options to
  // Steam's internal category names used in the DB

  it("maps solo playStyle to Single-player category", () => {
    const quiz: QuizAnswers = {
      genres: ["RPG"],
      priceRange: "any",
      playStyle: "solo",
      sessionLength: "any",
    };
    const profile = buildQuizProfile(quiz);
    expect(profile.categories.get("Single-player")).toBe(1.0);
  });

  it("maps coop playStyle to Co-op category", () => {
    const quiz: QuizAnswers = {
      genres: ["Action"],
      priceRange: "any",
      playStyle: "coop",
      sessionLength: "any",
    };
    const profile = buildQuizProfile(quiz);
    expect(profile.categories.get("Co-op")).toBe(1.0);
  });

  it("maps competitive playStyle to Multiplayer category", () => {
    const quiz: QuizAnswers = {
      genres: ["FPS"],
      priceRange: "any",
      playStyle: "competitive",
      sessionLength: "any",
    };
    const profile = buildQuizProfile(quiz);
    expect(profile.categories.get("Multiplayer")).toBe(1.0);
  });

  // "any" means no preference → should NOT add category weights
  // (otherwise every game would get a category match bonus)
  it("sets no categories when playStyle is any", () => {
    const quiz: QuizAnswers = {
      genres: ["RPG"],
      priceRange: "any",
      playStyle: "any",
      sessionLength: "any",
    };
    const profile = buildQuizProfile(quiz);
    expect(profile.categories.size).toBe(0);
  });
});

// ─────────────────────────────────────────────────────────────
// SIGNAL 3: Platform Activity Profile Builder
// Tests that thumbs up/down reviews are correctly weighted.
// Thumbs up boosts genres (+1.0); thumbs down reduces them (-0.5).
// ─────────────────────────────────────────────────────────────

describe("buildActivityProfile", () => {
  // Edge case: user has never reviewed any game → no activity signal
  it("returns null when user has no reviews", async () => {
    mockGetReviewByUserId.mockResolvedValue([]);
    const result = await buildActivityProfile(1);
    expect(result).toBeNull();
  });

  // Test the review sentiment weighting:
  // Positive review on game 1 (RPG) → +1.0 for RPG
  // Negative review on game 2 (RPG+Action) → -0.5 for RPG, -0.5 for Action
  // Net RPG = +1.0 - 0.5 = 0.5 → normalized to 1.0 (highest positive value)
  it("positive reviews boost genres, negative reviews reduce them", async () => {
    mockGetReviewByUserId.mockResolvedValue([
      { GameId: 1, review: true, Game: { id: 1, name: "G1" } },
      { GameId: 2, review: false, Game: { id: 2, name: "G2" } },
    ]);
    mockGetGenresForGames.mockResolvedValue(
      new Map([
        [1, ["RPG"]],
        [2, ["RPG", "Action"]],
      ])
    );

    const result = await buildActivityProfile(1);
    expect(result).not.toBeNull();
    expect(result!.genres.get("RPG")).toBe(1.0);
  });
});

// ─────────────────────────────────────────────────────────────
// Profile Merging (Dynamic Weight Redistribution)
// Tests the weighted averaging logic that combines multiple signals.
// When some signals are missing, their weight is redistributed
// proportionally to the remaining signals (weights always sum to 1.0).
// ─────────────────────────────────────────────────────────────

describe("mergeProfiles", () => {
  // Edge case: no profiles at all → empty result (triggers "take quiz" prompt)
  it("returns empty profile when no profiles are provided", () => {
    const result = mergeProfiles([]);
    expect(result.genres.size).toBe(0);
  });

  // Edge case: profiles exist but have no genre/category data → still empty
  it("returns empty profile when all profiles are empty", () => {
    const empty: TagProfile = {
      genres: new Map(),
      categories: new Map(),
      developers: new Map(),
      publishers: new Map(),
    };
    const result = mergeProfiles([{ profile: empty, weight: 0.6 }]);
    expect(result.genres.size).toBe(0);
  });

  // Dynamic redistribution test:
  // Steam profile has RPG=1.0 at weight 0.6, quiz is empty at weight 0.25.
  // Empty profiles are filtered out, so steam gets 0.6/0.6 = 100% weight.
  // RPG should remain 1.0 (not reduced to 0.6).
  it("redistributes weights when some signals are missing", () => {
    const steamProfile: TagProfile = {
      genres: new Map([["RPG", 1.0]]),
      categories: new Map(),
      developers: new Map(),
      publishers: new Map(),
    };
    const emptyProfile: TagProfile = {
      genres: new Map(),
      categories: new Map(),
      developers: new Map(),
      publishers: new Map(),
    };

    const result = mergeProfiles([
      { profile: steamProfile, weight: 0.6 },
      { profile: emptyProfile, weight: 0.25 },
    ]);
    expect(result.genres.get("RPG")).toBe(1.0);
  });

  // Weighted averaging math verification:
  // Profile A (weight 0.6): RPG=1.0, Action=0.5
  // Profile B (weight 0.4): RPG=0.8, Horror=1.0
  // Merged RPG = 1.0×0.6 + 0.8×0.4 = 0.92
  // Merged Action = 0.5×0.6 = 0.30 (only in A)
  // Merged Horror = 1.0×0.4 = 0.40 (only in B)
  it("merges two profiles with correct weighted averaging", () => {
    const profileA: TagProfile = {
      genres: new Map([["RPG", 1.0], ["Action", 0.5]]),
      categories: new Map(),
      developers: new Map(),
      publishers: new Map(),
    };
    const profileB: TagProfile = {
      genres: new Map([["RPG", 0.8], ["Horror", 1.0]]),
      categories: new Map(),
      developers: new Map(),
      publishers: new Map(),
    };

    const result = mergeProfiles([
      { profile: profileA, weight: 0.6 },
      { profile: profileB, weight: 0.4 },
    ]);

    expect(result.genres.get("RPG")).toBeCloseTo(0.92);
    expect(result.genres.get("Action")).toBeCloseTo(0.3);
    expect(result.genres.get("Horror")).toBeCloseTo(0.4);
  });
});

// ─────────────────────────────────────────────────────────────
// Game Scoring
// Tests the scoring formula that rates each game against a user profile.
// Formula: score = Σ(genre×3) + Σ(category×2) + Σ(developer×1) + price/session factors
// Also tests that human-readable explanation reasons are generated.
// ─────────────────────────────────────────────────────────────

describe("scoreGame", () => {
  // Baseline game with known tags for predictable scoring
  const baseGame = {
    genres: '["RPG","Action"]',
    categories: '["Single-player"]',
    publisher: "Valve",
    developers: '["Valve"]',
    price: 29.99,
  };

  // Genre matches are the strongest signal (weight 3).
  // User profile has RPG=1.0 → score = 1.0 × 3 = 3
  it("scores genre matches with weight 3", () => {
    const profile: TagProfile = {
      genres: new Map([["RPG", 1.0]]),
      categories: new Map(),
      developers: new Map(),
      publishers: new Map(),
    };
    const { score } = scoreGame(baseGame, profile);
    expect(score).toBe(3);
  });

  // Category matches have weight 2 (e.g., Single-player, Co-op).
  // User profile has Single-player=1.0 → score = 1.0 × 2 = 2
  it("scores category matches with weight 2", () => {
    const profile: TagProfile = {
      genres: new Map(),
      categories: new Map([["Single-player", 1.0]]),
      developers: new Map(),
      publishers: new Map(),
    };
    const { score } = scoreGame(baseGame, profile);
    expect(score).toBe(2);
  });

  // Developer matches have weight 1 (weaker than genre/category).
  // User profile has Valve=0.8 → score = 0.8 × 1 = 0.8
  it("scores developer matches with weight 1", () => {
    const profile: TagProfile = {
      genres: new Map(),
      categories: new Map(),
      developers: new Map([["Valve", 0.8]]),
      publishers: new Map(),
    };
    const { score } = scoreGame(baseGame, profile);
    expect(score).toBeCloseTo(0.8);
  });

  // Price penalty test: game costs $29.99 but user set "under10" budget.
  // Score should be multiplied by a penalty factor (0.4-0.7 depending on how far over).
  // We compare against the same game scored without quiz to confirm reduction.
  it("applies soft price penalty when game exceeds budget", () => {
    const profile: TagProfile = {
      genres: new Map([["RPG", 1.0]]),
      categories: new Map(),
      developers: new Map(),
      publishers: new Map(),
    };
    const quiz: QuizAnswers = {
      genres: ["RPG"],
      priceRange: "under10",
      playStyle: "any",
      sessionLength: "any",
    };
    const { score: penalized } = scoreGame(baseGame, profile, quiz);
    const { score: unpenalized } = scoreGame(baseGame, profile);
    expect(penalized).toBeLessThan(unpenalized);
  });

  // "any" price range means no budget preference → no penalty applied
  it("no price penalty when priceRange is any", () => {
    const profile: TagProfile = {
      genres: new Map([["RPG", 1.0]]),
      categories: new Map(),
      developers: new Map(),
      publishers: new Map(),
    };
    const quiz: QuizAnswers = {
      genres: ["RPG"],
      priceRange: "any",
      playStyle: "any",
      sessionLength: "any",
    };
    const { score: withQuiz } = scoreGame(baseGame, profile, quiz);
    const { score: withoutQuiz } = scoreGame(baseGame, profile);
    expect(withQuiz).toBe(withoutQuiz);
  });

  // Session length bonus test: "quick" sessions get a +0.3 bonus
  // for Casual/Puzzle genres (they suit short play sessions).
  // Compare score with "quick" vs "any" to verify the bonus is applied.
  it("adds session length bonus for matching genres", () => {
    const casualGame = { ...baseGame, genres: '["Casual","Puzzle"]' };
    const profile: TagProfile = {
      genres: new Map([["Casual", 1.0], ["Puzzle", 0.5]]),
      categories: new Map(),
      developers: new Map(),
      publishers: new Map(),
    };
    const quickQuiz: QuizAnswers = {
      genres: ["Casual"],
      priceRange: "any",
      playStyle: "any",
      sessionLength: "quick",
    };
    const anyQuiz: QuizAnswers = {
      genres: ["Casual"],
      priceRange: "any",
      playStyle: "any",
      sessionLength: "any",
    };
    const { score: withBonus } = scoreGame(casualGame, profile, quickQuiz);
    const { score: noBonus } = scoreGame(casualGame, profile, anyQuiz);
    expect(withBonus).toBeGreaterThan(noBonus);
  });

  // Verify that scoreGame produces human-readable explanation strings
  // so the UI can show "why" a game was recommended
  it("generates human-readable reasons", () => {
    const profile: TagProfile = {
      genres: new Map([["RPG", 1.0]]),
      categories: new Map([["Single-player", 0.8]]),
      developers: new Map(),
      publishers: new Map(),
    };
    const { reasons } = scoreGame(baseGame, profile);
    expect(reasons).toContainEqual(expect.stringContaining("RPG"));
    expect(reasons).toContainEqual(expect.stringContaining("Single-player"));
  });

  // UI only shows 3 reason bullets max, so scoreGame should cap at 3
  // even when there are more matching tags
  it("limits reasons to 3", () => {
    const profile: TagProfile = {
      genres: new Map([["RPG", 1.0], ["Action", 0.9]]),
      categories: new Map([["Single-player", 0.8]]),
      developers: new Map([["Valve", 0.7]]),
      publishers: new Map([["Valve", 0.6]]),
    };
    const { reasons } = scoreGame(baseGame, profile);
    expect(reasons.length).toBeLessThanOrEqual(3);
  });

  // When the user's profile has no overlapping tags with the game,
  // score should be exactly 0 (game won't appear in recommendations)
  it("returns score 0 when no tags match", () => {
    const profile: TagProfile = {
      genres: new Map([["Horror", 1.0]]),
      categories: new Map(),
      developers: new Map(),
      publishers: new Map(),
    };
    const { score } = scoreGame(baseGame, profile);
    expect(score).toBe(0);
  });
});

// ─────────────────────────────────────────────────────────────
// Full Recommendation Pipeline (Integration of all components)
// Tests the main getRecommendations() entry point end-to-end,
// with mocked data sources. Verifies the full flow:
// build profiles → merge → score all games → filter owned → sort → format output
//
// NOTE: These still mock the DB/API layer. They test that the
// pipeline correctly orchestrates all the components above.
// For actual DB query correctness, see lib/crud.quiz.test.ts.
// ─────────────────────────────────────────────────────────────

describe("getRecommendations", () => {
  // 3 test games with distinct genres so we can predict scoring outcomes
  const mockGames = [
    { id: 10, name: "RPG Quest", genres: '["RPG"]', categories: '["Single-player"]', publisher: "PubA", developers: '["DevA"]', price: 19.99, description: "" },
    { id: 20, name: "Action Blast", genres: '["Action"]', categories: '["Multiplayer"]', publisher: "PubB", developers: '["DevB"]', price: 0, description: "" },
    { id: 30, name: "Horror Night", genres: '["Horror"]', categories: '["Single-player"]', publisher: "PubC", developers: '["DevC"]', price: 39.99, description: "" },
  ];

  // When user has no Steam library, no quiz, and no reviews/reactions,
  // there's nothing to build a profile from → return empty array.
  // The frontend uses this to show the "take the quiz" prompt.
  it("returns empty when no signals are available", async () => {
    mockGetSteamOwnedGames.mockResolvedValue(null);
    mockGetQuizAnswer.mockResolvedValue(null);
    mockGetReviewByUserId.mockResolvedValue([]);

    const { recommendations } = await getRecommendations({ userId: 1 });
    expect(recommendations).toEqual([]);
  });

  // Verify signals metadata is returned correctly alongside recommendations
  it("returns signals metadata reflecting available data sources", async () => {
    mockGetQuizAnswer.mockResolvedValue({
      genres: ["RPG"],
      priceRange: "any",
      playStyle: "solo",
      sessionLength: "any",
    });
    mockGetReviewByUserId.mockResolvedValue([]);
    mockGetAllGamesForScoring.mockResolvedValue(mockGames);

    const { signals } = await getRecommendations({ userId: 1 });
    expect(signals).toEqual({
      hasSteam: false,
      hasQuiz: true,
      hasActivity: false,
    });
  });

  // Quiz-only scenario: user took the quiz (RPG + solo) but has no Steam/activity.
  // RPG Quest should be #1 because it matches both RPG genre AND Single-player category.
  // Also verify the output shape: matchPercent, reasons, imageUrl are all populated.
  it("returns recommendations with quiz-only signal", async () => {
    mockGetQuizAnswer.mockResolvedValue({
      genres: ["RPG"],
      priceRange: "any",
      playStyle: "solo",
      sessionLength: "any",
    });
    mockGetReviewByUserId.mockResolvedValue([]);
    mockGetAllGamesForScoring.mockResolvedValue(mockGames);

    const { recommendations } = await getRecommendations({ userId: 1 });
    expect(recommendations.length).toBeGreaterThan(0);
    expect(recommendations[0].gameName).toBe("RPG Quest");
    expect(recommendations[0].matchPercent).toBeGreaterThan(0);
    expect(recommendations[0].reasons.length).toBeGreaterThan(0);
    expect(recommendations[0].imageUrl).toContain("header.jpg");
  });

  // Ownership filtering: user owns RPG Quest (appid 10) on Steam.
  // Even though it matches their profile, it should NOT appear in results
  // because they already have it.
  it("excludes games the user already owns", async () => {
    mockGetSteamOwnedGames.mockResolvedValue([
      { appid: 10, name: "RPG Quest", playtime_forever: 100 },
    ]);
    mockGetGenresForGames.mockResolvedValue(new Map([[10, ["RPG"]]]));
    mockGetQuizAnswer.mockResolvedValue(null);
    mockGetReviewByUserId.mockResolvedValue([]);
    mockGetAllGamesForScoring.mockResolvedValue(mockGames);

    const { recommendations } = await getRecommendations({ userId: 1, steamId: "12345" });
    const ids = recommendations.map((r) => r.gameId);
    expect(ids).not.toContain(10);
  });

  // Results should be sorted best-match-first (descending score).
  // This is critical for the UI — the top card should always be the best match.
  it("returns results sorted by score descending", async () => {
    mockGetQuizAnswer.mockResolvedValue({
      genres: ["RPG", "Action"],
      priceRange: "any",
      playStyle: "any",
      sessionLength: "any",
    });
    mockGetReviewByUserId.mockResolvedValue([]);
    mockGetAllGamesForScoring.mockResolvedValue(mockGames);

    const { recommendations } = await getRecommendations({ userId: 1 });
    for (let i = 1; i < recommendations.length; i++) {
      expect(recommendations[i - 1].score).toBeGreaterThanOrEqual(recommendations[i].score);
    }
  });

  // matchPercent is normalized to 0-100 and clamped to 1-99 range.
  // We never show 0% (meaningless) or 100% (implies perfect certainty).
  it("clamps matchPercent between 1 and 99", async () => {
    mockGetQuizAnswer.mockResolvedValue({
      genres: ["RPG"],
      priceRange: "any",
      playStyle: "any",
      sessionLength: "any",
    });
    mockGetReviewByUserId.mockResolvedValue([]);
    mockGetAllGamesForScoring.mockResolvedValue(mockGames);

    const { recommendations } = await getRecommendations({ userId: 1 });
    for (const r of recommendations) {
      expect(r.matchPercent).toBeGreaterThanOrEqual(1);
      expect(r.matchPercent).toBeLessThanOrEqual(99);
    }
  });

  // All-three-signals scenario: Steam (plays RPGs), Quiz (likes RPG + solo),
  // and Activity (positively reviewed an RPG game).
  // All signals agree on RPG → RPG Quest should be the top recommendation.
  // Note: getGenresForGames is called twice (once for Steam, once for Activity),
  // so we use mockResolvedValueOnce to return different data for each call.
  it("combines all three signals when available", async () => {
    // Steam signal: user plays RPGs heavily
    mockGetSteamOwnedGames.mockResolvedValue([
      { appid: 999, name: "Other RPG", playtime_forever: 600 },
    ]);

    // Quiz signal: user explicitly chose RPG + solo
    mockGetQuizAnswer.mockResolvedValue({
      genres: ["RPG"],
      priceRange: "any",
      playStyle: "solo",
      sessionLength: "any",
    });

    // Activity signal: user positively reviewed an RPG
    mockGetReviewByUserId.mockResolvedValue([
      { GameId: 10, review: true, Game: { id: 10, name: "RPG Quest" } },
    ]);

    // Two separate calls to getGenresForGames: one for Steam profile, one for Activity profile
    mockGetGenresForGames
      .mockResolvedValueOnce(new Map([[999, ["RPG"]]]))   // called by buildSteamProfile
      .mockResolvedValueOnce(new Map([[10, ["RPG"]]]));    // called by buildActivityProfile

    mockGetAllGamesForScoring.mockResolvedValue(mockGames);

    const { recommendations } = await getRecommendations({ userId: 1, steamId: "12345" });
    expect(recommendations.length).toBeGreaterThan(0);
    // RPG Quest matches all 3 signals → should be the top recommendation
    expect(recommendations[0].gameName).toBe("RPG Quest");
  });
});
