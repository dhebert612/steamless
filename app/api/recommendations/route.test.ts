/**
 * Unit tests for the Recommendations API route (app/api/recommendations/route.ts)
 *
 * WHAT THESE TESTS COVER:
 * These test the HTTP layer of the Recommendations API:
 *   - Authentication: only logged-in users can get recommendations
 *   - Response shape: recommendations array + signals metadata object
 *   - Caching: Cache-Control header is set to private, no-cache
 *   - Error handling: graceful 500 when the recommender engine throws
 *
 * WHY WE ONLY MOCK SESSION AND RECOMMENDER:
 * Signal detection (hasSteam, hasQuiz, hasActivity) is now done inside
 * getRecommendations to avoid duplicate DB queries. The route simply
 * passes through the response from the recommender. CRUD functions are
 * no longer called directly by the route.
 *
 * WHAT THESE TESTS DO NOT COVER:
 * - Whether getRecommendations produces correct scores (tested in recommender.test.ts)
 * - Whether CRUD functions return correct data from DB (tested in crud.quiz.test.ts)
 * - Full client→API→recommender→DB flow (verified manually via /recommendations page)
 */

import { GET } from "./route";

// ── Mock Setup ──
// Mock session (auth) and recommender (engine).
// CRUD is no longer mocked here — the route doesn't call it directly.

jest.mock("@/lib/session", () => ({
  getSession: jest.fn(),
}));

jest.mock("@/lib/recommender", () => ({
  getRecommendations: jest.fn(),
}));

jest.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      update: jest.fn().mockResolvedValue({}),
    },
  },
}));

import { getSession } from "@/lib/session";
import { getRecommendations } from "@/lib/recommender";

const mockGetSession = getSession as jest.Mock;
const mockGetRecommendations = getRecommendations as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
});

describe("GET /api/recommendations", () => {
  // Auth guard: unauthenticated users get 401.
  // The frontend redirects to login when it receives this.
  it("returns 401 when not logged in", async () => {
    mockGetSession.mockResolvedValue({});
    const response = await GET();
    expect(response.status).toBe(401);
    const data = await response.json();
    expect(data.error).toBeDefined();
  });

  // Happy path: user has all three signals (Steam, Quiz, Activity).
  // Verify the response includes both the recommendations array AND
  // the signals metadata that the frontend uses to show signal badges.
  it("returns recommendations with signals metadata", async () => {
    mockGetSession.mockResolvedValue({ userId: 1, steamId: "12345" });
    mockGetRecommendations.mockResolvedValue({
      recommendations: [
        {
          gameId: 10,
          gameName: "RPG Quest",
          score: 5.0,
          matchPercent: 99,
          reasons: ["Matches your taste in RPG games"],
          imageUrl: "https://cdn.steam/apps/10/header.jpg",
          price: 19.99,
        },
      ],
      signals: {
        hasSteam: true,
        hasQuiz: true,
        hasActivity: true,
      },
    });

    const response = await GET();
    expect(response.status).toBe(200);
    const data = await response.json();

    // Verify recommendations are passed through correctly
    expect(data.recommendations).toHaveLength(1);
    expect(data.recommendations[0].gameName).toBe("RPG Quest");

    // Verify signal metadata is passed through from the recommender
    expect(data.signals).toEqual({
      hasSteam: true,
      hasQuiz: true,
      hasActivity: true,
    });
  });

  // Quiz-only scenario: user has no Steam account linked and no activity.
  // Verify that signals correctly reflect this partial state.
  it("returns correct signals when only quiz is available", async () => {
    mockGetSession.mockResolvedValue({ userId: 1 }); // no steamId
    mockGetRecommendations.mockResolvedValue({
      recommendations: [],
      signals: {
        hasSteam: false,
        hasQuiz: true,
        hasActivity: false,
      },
    });

    const response = await GET();
    const data = await response.json();

    expect(data.signals).toEqual({
      hasSteam: false,
      hasQuiz: true,
      hasActivity: false,
    });
  });

  // No-signals scenario: user just signed up, hasn't done anything.
  // Frontend uses this to show the "Take the quiz / Link Steam" prompt.
  it("returns empty recommendations with no signals", async () => {
    mockGetSession.mockResolvedValue({ userId: 1 });
    mockGetRecommendations.mockResolvedValue({
      recommendations: [],
      signals: {
        hasSteam: false,
        hasQuiz: false,
        hasActivity: false,
      },
    });

    const response = await GET();
    const data = await response.json();

    expect(data.recommendations).toEqual([]);
    expect(data.signals).toEqual({
      hasSteam: false,
      hasQuiz: false,
      hasActivity: false,
    });
  });

  // Verify that the route passes the correct params to the recommender.
  // This is important because steamId is optional — if the user isn't
  // linked to Steam, it should be undefined (not null or empty string).
  it("passes userId and steamId to getRecommendations", async () => {
    mockGetSession.mockResolvedValue({ userId: 42, steamId: "76561198000" });
    mockGetRecommendations.mockResolvedValue({
      recommendations: [],
      signals: { hasSteam: true, hasQuiz: false, hasActivity: false },
    });

    await GET();
    expect(mockGetRecommendations).toHaveBeenCalledWith({
      userId: 42,
      steamId: "76561198000",
    });
  });

  // Verify caching header: "private" because recommendations are personalized,
  // "no-cache" so the browser always revalidates (e.g. after quiz submission).
  it("sets Cache-Control header to private with no-cache", async () => {
    mockGetSession.mockResolvedValue({ userId: 1 });
    mockGetRecommendations.mockResolvedValue({
      recommendations: [],
      signals: { hasSteam: false, hasQuiz: false, hasActivity: false },
    });

    const response = await GET();
    expect(response.headers.get("Cache-Control")).toBe("private, no-cache");
  });

  // Defensive error handling: if the recommender engine throws
  // (e.g., DB connection lost mid-query), return 500 with a safe message.
  // The actual error is logged server-side for debugging.
  it("returns 500 on internal error", async () => {
    mockGetSession.mockResolvedValue({ userId: 1 });
    mockGetRecommendations.mockRejectedValue(new Error("Engine crash"));

    const response = await GET();
    expect(response.status).toBe(500);
    const data = await response.json();
    expect(data.error).toBe("Internal server error");
  });
});
