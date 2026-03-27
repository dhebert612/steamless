/**
 * Integration tests for Quiz & Recommendation CRUD functions (lib/crud.ts)
 *
 * WHY THESE TESTS EXIST:
 * The API route tests (quiz/route.test.ts, recommendations/route.test.ts)
 * mock the CRUD layer entirely — they test route handler logic (auth, validation,
 * status codes) but never verify that the actual database queries work.
 *
 * These tests fill that gap. They mock only the Prisma client (the lowest layer),
 * NOT the CRUD functions themselves. This means:
 *   - upsertQuizAnswer's actual code runs (JSON.stringify, upsert call, field mapping)
 *   - getQuizAnswer's actual code runs (findUnique, parseGenres, null check)
 *   - getGameReactionsByUserId's actual code runs (findMany, null filter)
 *   - getAllGamesForScoring's actual code runs (findMany with select)
 *
 * This catches bugs that mocked tests miss:
 *   - Field name mismatches between code and schema (e.g., "UserId" vs "userId")
 *   - JSON serialization issues (e.g., genres stored as string but queried as array)
 *   - Missing null checks or filter logic
 *   - Wrong Prisma method calls (findUnique vs findFirst, create vs upsert)
 *
 * LIMITATION:
 * We still mock Prisma (not a real DB) because the project uses Azure SQL
 * which requires network access. For true end-to-end DB testing, you would
 * use a local SQL Server container or an in-memory DB. These tests verify
 * the code between the CRUD function and the Prisma call — the "glue" layer
 * that the route tests skip entirely.
 */

// Mock Prisma at the module level — this replaces the real DB connection
// with controlled mock functions so we can verify what queries CRUD sends.
jest.mock("./prisma", () => ({
  prisma: {
    quizAnswer: {
      upsert: jest.fn(),
      findUnique: jest.fn(),
    },
    reaction: {
      findMany: jest.fn(),
    },
    game: {
      findMany: jest.fn(),
    },
  },
}));

import { prisma } from "./prisma";
import {
  upsertQuizAnswer,
  getQuizAnswer,
  getGameReactionsByUserId,
  getAllGamesForScoring,
} from "./crud";

const mockQuizUpsert = prisma.quizAnswer.upsert as jest.Mock;
const mockQuizFindUnique = prisma.quizAnswer.findUnique as jest.Mock;
const mockReactionFindMany = prisma.reaction.findMany as jest.Mock;
const mockGameFindMany = prisma.game.findMany as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
});

// ─────────────────────────────────────────────────────────────
// upsertQuizAnswer
// Tests that the function correctly:
//   1. Serializes the genres array to JSON before sending to Prisma
//   2. Uses upsert (not create) so retaking the quiz overwrites old answers
//   3. Maps the UserId correctly in both the where and create clauses
// ─────────────────────────────────────────────────────────────

describe("upsertQuizAnswer", () => {
  const quizData = {
    genres: ["RPG", "Action", "Horror"],
    priceRange: "under30",
    playStyle: "solo",
    sessionLength: "medium",
  };

  // Verify the function calls prisma.quizAnswer.upsert with correctly
  // serialized data. genres[] must be JSON.stringify'd because the DB
  // column is a string, not an array.
  it("calls prisma.quizAnswer.upsert with serialized genres and correct userId", async () => {
    mockQuizUpsert.mockResolvedValue({ id: 1, UserId: 42, ...quizData });

    await upsertQuizAnswer(42, quizData);

    expect(mockQuizUpsert).toHaveBeenCalledTimes(1);
    const call = mockQuizUpsert.mock.calls[0][0];

    // where clause should find by UserId (unique constraint)
    expect(call.where).toEqual({ UserId: 42 });

    // create clause should include UserId + serialized genres
    expect(call.create.UserId).toBe(42);
    expect(call.create.genres).toBe(JSON.stringify(["RPG", "Action", "Horror"]));
    expect(call.create.priceRange).toBe("under30");
    expect(call.create.playStyle).toBe("solo");
    expect(call.create.sessionLength).toBe("medium");

    // update clause should have the same data (minus UserId — can't change)
    expect(call.update.genres).toBe(JSON.stringify(["RPG", "Action", "Horror"]));
    expect(call.update.priceRange).toBe("under30");
  });

  // Verify the function returns whatever Prisma returns (passthrough)
  it("returns the upserted record from Prisma", async () => {
    const dbRow = { id: 1, UserId: 42, genres: '["RPG"]', priceRange: "any", playStyle: "any", sessionLength: "any" };
    mockQuizUpsert.mockResolvedValue(dbRow);

    const result = await upsertQuizAnswer(42, { genres: ["RPG"], priceRange: "any", playStyle: "any", sessionLength: "any" });
    expect(result).toEqual(dbRow);
  });
});

// ─────────────────────────────────────────────────────────────
// getQuizAnswer
// Tests that the function correctly:
//   1. Queries by UserId (not by quiz ID)
//   2. Parses the JSON genres string back into a string[]
//   3. Returns null when no quiz exists (not an error)
// ─────────────────────────────────────────────────────────────

describe("getQuizAnswer", () => {
  // Happy path: quiz exists → parse genres JSON and return structured data.
  // This catches the bug where genres is stored as '["RPG","Action"]' in the DB
  // but needs to come back as ["RPG", "Action"] in the API response.
  it("parses genres from JSON string and returns structured quiz data", async () => {
    mockQuizFindUnique.mockResolvedValue({
      id: 1,
      UserId: 1,
      genres: '["RPG","Action"]',
      priceRange: "under30",
      playStyle: "coop",
      sessionLength: "long",
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const result = await getQuizAnswer(1);

    // Verify findUnique is called with the right where clause
    expect(mockQuizFindUnique).toHaveBeenCalledWith({ where: { UserId: 1 } });

    // Verify genres are parsed from JSON string to array
    expect(result).not.toBeNull();
    expect(result!.genres).toEqual(["RPG", "Action"]);
    expect(Array.isArray(result!.genres)).toBe(true);

    // Verify other fields pass through correctly
    expect(result!.priceRange).toBe("under30");
    expect(result!.playStyle).toBe("coop");
    expect(result!.sessionLength).toBe("long");
  });

  // Edge case: user hasn't taken quiz → Prisma returns null → function returns null.
  // This is NOT an error condition — the frontend shows the quiz prompt.
  it("returns null when no quiz answer exists for the user", async () => {
    mockQuizFindUnique.mockResolvedValue(null);

    const result = await getQuizAnswer(999);
    expect(result).toBeNull();
    expect(mockQuizFindUnique).toHaveBeenCalledWith({ where: { UserId: 999 } });
  });

  // Edge case: genres stored as comma-separated string instead of JSON array.
  // The parseGenres helper in crud.ts handles both formats — verify this works.
  it("handles comma-separated genres string (parseGenres fallback)", async () => {
    mockQuizFindUnique.mockResolvedValue({
      id: 2,
      UserId: 2,
      genres: "RPG,Action,Horror",
      priceRange: "any",
      playStyle: "any",
      sessionLength: "any",
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const result = await getQuizAnswer(2);
    expect(result).not.toBeNull();
    expect(result!.genres).toEqual(["RPG", "Action", "Horror"]);
  });
});

// ─────────────────────────────────────────────────────────────
// getGameReactionsByUserId
// Tests that the function correctly:
//   1. Queries reactions filtered to game-targeted only (GameId not null)
//   2. Selects only the fields needed (GameId, emoji) — not full reaction rows
//   3. Filters out any reactions where GameId is null (comment/profile reactions)
// ─────────────────────────────────────────────────────────────

describe("getGameReactionsByUserId", () => {
  // Happy path: user has reactions on games → return them with just GameId + emoji.
  // The recommender only needs these two fields to determine genre weights.
  it("returns game-targeted reactions with GameId and emoji only", async () => {
    mockReactionFindMany.mockResolvedValue([
      { GameId: 10, emoji: "heart" },
      { GameId: 20, emoji: "thumbsUp" },
    ]);

    const result = await getGameReactionsByUserId(1);

    // Verify the Prisma query filters to game reactions only
    expect(mockReactionFindMany).toHaveBeenCalledWith({
      where: { UserId: 1, GameId: { not: null } },
      select: { GameId: true, emoji: true },
    });

    expect(result).toEqual([
      { GameId: 10, emoji: "heart" },
      { GameId: 20, emoji: "thumbsUp" },
    ]);
  });

  // Edge case: Prisma might return rows where GameId is null despite the where clause
  // (e.g., due to a race condition or DB inconsistency). The function has a post-filter
  // to ensure these are excluded.
  it("filters out reactions where GameId is null (safety net)", async () => {
    mockReactionFindMany.mockResolvedValue([
      { GameId: 10, emoji: "heart" },
      { GameId: null, emoji: "laugh" }, // comment reaction that slipped through
    ]);

    const result = await getGameReactionsByUserId(1);
    expect(result).toHaveLength(1);
    expect(result[0].GameId).toBe(10);
  });

  // Edge case: user has no game reactions → empty array (not null).
  // The recommender checks .length === 0, so returning null would crash it.
  it("returns empty array when user has no game reactions", async () => {
    mockReactionFindMany.mockResolvedValue([]);

    const result = await getGameReactionsByUserId(1);
    expect(result).toEqual([]);
  });
});

// ─────────────────────────────────────────────────────────────
// getAllGamesForScoring
// Tests that the function fetches all games with exactly the fields
// needed by the recommendation engine — no more, no less.
// ─────────────────────────────────────────────────────────────

describe("getAllGamesForScoring", () => {
  // Verify the select clause includes exactly the fields the recommender needs.
  // Missing a field here would cause scoreGame() to fail silently
  // (e.g., if "genres" was missing, every game would score 0).
  it("queries all games with the correct select fields for scoring", async () => {
    const mockGames = [
      { id: 1, name: "Game A", genres: '["RPG"]', categories: '["Single-player"]', publisher: "Pub", developers: '["Dev"]', price: 19.99, description: "A game" },
    ];
    mockGameFindMany.mockResolvedValue(mockGames);

    const result = await getAllGamesForScoring();

    // Verify the select clause matches what the recommender expects
    expect(mockGameFindMany).toHaveBeenCalledWith({
      select: {
        id: true,
        name: true,
        genres: true,
        categories: true,
        publisher: true,
        developers: true,
        price: true,
        description: true,
      },
    });

    // Verify data passes through unmodified
    expect(result).toEqual(mockGames);
  });

  // Edge case: no games in DB → empty array. The recommender handles this
  // gracefully (returns empty recommendations), but verify the CRUD layer
  // doesn't throw or return null.
  it("returns empty array when no games exist", async () => {
    mockGameFindMany.mockResolvedValue([]);
    const result = await getAllGamesForScoring();
    expect(result).toEqual([]);
  });
});
