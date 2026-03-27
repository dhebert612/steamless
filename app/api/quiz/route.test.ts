/**
 * Unit tests for the Quiz API route (app/api/quiz/route.ts)
 *
 * WHAT THESE TESTS COVER:
 * These test the HTTP layer of the Quiz API — the route handler logic that sits
 * between the client and the database. Specifically:
 *   - Authentication: only logged-in users can access the quiz
 *   - Input validation: all POST fields are validated against allowed values
 *   - Response format: correct status codes and JSON shape for every scenario
 *   - Error handling: graceful 500 responses when dependencies fail
 *
 * WHY WE MOCK SESSION AND CRUD:
 * These are unit tests for the route handler, not the database layer.
 * We mock getSession (to simulate logged-in/out states) and CRUD functions
 * (to control what "the DB" returns) so we can test every code path:
 *   - What happens when the user isn't logged in? (401)
 *   - What happens when they send "priceRange: cheap"? (400 — invalid)
 *   - What happens when the DB throws? (500)
 *
 * WHAT THESE TESTS DO NOT COVER:
 * - Whether upsertQuizAnswer actually writes to the DB correctly
 * - Whether getQuizAnswer actually queries the right table/columns
 * - Whether the Prisma schema matches the SQL table structure
 * Those concerns are covered by integration tests in lib/crud.quiz.test.ts.
 */

import { GET, POST } from "./route";
import { NextRequest } from "next/server";

// ── Mock Setup ──
// Mock session to simulate auth states, mock CRUD to avoid hitting the DB.

jest.mock("@/lib/session", () => ({
  getSession: jest.fn(),
}));

jest.mock("@crud", () => ({
  getQuizAnswer: jest.fn(),
  upsertQuizAnswer: jest.fn(),
}));

import { getSession } from "@/lib/session";
import { getQuizAnswer, upsertQuizAnswer } from "@crud";

const mockGetSession = getSession as jest.Mock;
const mockGetQuizAnswer = getQuizAnswer as jest.Mock;
const mockUpsertQuizAnswer = upsertQuizAnswer as jest.Mock;

// Reset mocks between tests so each test starts with a clean slate
beforeEach(() => {
  jest.clearAllMocks();
});

// ─────────────────────────────────────────────────────────────
// GET /api/quiz
// Returns the user's saved quiz answers, or null if they haven't taken it.
// Used by the quiz page to pre-fill answers when retaking the quiz.
// ─────────────────────────────────────────────────────────────

describe("GET /api/quiz", () => {
  // Auth guard: unauthenticated requests should be rejected.
  // getSession() returns {} (no userId) → 401.
  it("returns 401 when not logged in", async () => {
    mockGetSession.mockResolvedValue({});
    const response = await GET();
    expect(response.status).toBe(401);
    const data = await response.json();
    expect(data.error).toBeDefined();
  });

  // Happy path: user is logged in and has taken the quiz → return their answers.
  // Verify that getQuizAnswer is called with the correct userId.
  it("returns quiz answers when they exist", async () => {
    mockGetSession.mockResolvedValue({ userId: 1 });
    const mockQuiz = {
      genres: ["RPG", "Action"],
      priceRange: "under30",
      playStyle: "solo",
      sessionLength: "medium",
    };
    mockGetQuizAnswer.mockResolvedValue(mockQuiz);

    const response = await GET();
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.quiz).toEqual(mockQuiz);
    expect(mockGetQuizAnswer).toHaveBeenCalledWith(1);
  });

  // User is logged in but hasn't taken the quiz yet → return null.
  // The frontend uses this to show the empty quiz form vs pre-filled form.
  it("returns null quiz when user has not taken quiz", async () => {
    mockGetSession.mockResolvedValue({ userId: 1 });
    mockGetQuizAnswer.mockResolvedValue(null);

    const response = await GET();
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.quiz).toBeNull();
  });

  // Defensive error handling: if getSession throws (e.g., session cookie corrupted),
  // return 500 instead of crashing the server.
  it("returns 500 on internal error", async () => {
    mockGetSession.mockRejectedValue(new Error("DB down"));
    const response = await GET();
    expect(response.status).toBe(500);
  });
});

// ─────────────────────────────────────────────────────────────
// POST /api/quiz
// Saves or overwrites quiz answers. Validates all fields before persisting.
// This is the most validation-heavy endpoint — every field has an allowed set.
// ─────────────────────────────────────────────────────────────

describe("POST /api/quiz", () => {
  /** Helper to create a NextRequest with JSON body */
  function makeRequest(body: unknown): NextRequest {
    return new NextRequest("http://localhost/api/quiz", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  }

  // Valid body that all tests can reference as a baseline
  const validBody = {
    genres: ["RPG", "Action"],
    priceRange: "under30",
    playStyle: "solo",
    sessionLength: "medium",
  };

  // Auth guard: must be logged in to submit quiz answers
  it("returns 401 when not logged in", async () => {
    mockGetSession.mockResolvedValue({});
    const response = await POST(makeRequest(validBody));
    expect(response.status).toBe(401);
  });

  // Happy path: valid submission → 200 with success flag.
  // Verify upsertQuizAnswer is called with correct userId and data.
  it("returns 200 on valid submission", async () => {
    mockGetSession.mockResolvedValue({ userId: 1 });
    mockUpsertQuizAnswer.mockResolvedValue({ id: 1, ...validBody });

    const response = await POST(makeRequest(validBody));
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.success).toBe(true);
    expect(mockUpsertQuizAnswer).toHaveBeenCalledWith(1, validBody);
  });

  // ── Validation Tests ──
  // These verify the server rejects invalid inputs BEFORE they reach the DB.
  // This is important because the DB stores genres as a JSON string —
  // if we let garbage in, the recommendation engine would break.

  // genres must be a non-empty array (user must select at least one genre)
  it("returns 400 when genres is empty", async () => {
    mockGetSession.mockResolvedValue({ userId: 1 });
    const response = await POST(makeRequest({ ...validBody, genres: [] }));
    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toContain("genre");
  });

  // genres must be an array, not a string
  it("returns 400 when genres is not an array", async () => {
    mockGetSession.mockResolvedValue({ userId: 1 });
    const response = await POST(makeRequest({ ...validBody, genres: "RPG" }));
    expect(response.status).toBe(400);
  });

  // priceRange must be one of: "free", "under10", "under30", "under60", "any"
  it("returns 400 for invalid priceRange", async () => {
    mockGetSession.mockResolvedValue({ userId: 1 });
    const response = await POST(makeRequest({ ...validBody, priceRange: "cheap" }));
    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toContain("price");
  });

  // playStyle must be one of: "solo", "coop", "competitive", "any"
  it("returns 400 for invalid playStyle", async () => {
    mockGetSession.mockResolvedValue({ userId: 1 });
    const response = await POST(makeRequest({ ...validBody, playStyle: "duo" }));
    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toContain("play style");
  });

  // sessionLength must be one of: "quick", "medium", "long", "any"
  it("returns 400 for invalid sessionLength", async () => {
    mockGetSession.mockResolvedValue({ userId: 1 });
    const response = await POST(makeRequest({ ...validBody, sessionLength: "infinite" }));
    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toContain("session length");
  });

  // ── Exhaustive Enum Validation ──
  // These loop through every valid value for each enum field to confirm
  // the route accepts all of them. This catches off-by-one errors in the
  // validation arrays (e.g., accidentally leaving out "under60").

  it("accepts all valid priceRange values", async () => {
    mockGetSession.mockResolvedValue({ userId: 1 });
    mockUpsertQuizAnswer.mockResolvedValue({ id: 1 });

    for (const priceRange of ["free", "under10", "under30", "under60", "any"]) {
      const response = await POST(makeRequest({ ...validBody, priceRange }));
      expect(response.status).toBe(200);
    }
  });

  it("accepts all valid playStyle values", async () => {
    mockGetSession.mockResolvedValue({ userId: 1 });
    mockUpsertQuizAnswer.mockResolvedValue({ id: 1 });

    for (const playStyle of ["solo", "coop", "competitive", "any"]) {
      const response = await POST(makeRequest({ ...validBody, playStyle }));
      expect(response.status).toBe(200);
    }
  });

  it("accepts all valid sessionLength values", async () => {
    mockGetSession.mockResolvedValue({ userId: 1 });
    mockUpsertQuizAnswer.mockResolvedValue({ id: 1 });

    for (const sessionLength of ["quick", "medium", "long", "any"]) {
      const response = await POST(makeRequest({ ...validBody, sessionLength }));
      expect(response.status).toBe(200);
    }
  });

  // Defensive error handling: if the DB throws during upsert,
  // return 500 instead of leaking the error to the client.
  it("returns 500 on internal error", async () => {
    mockGetSession.mockResolvedValue({ userId: 1 });
    mockUpsertQuizAnswer.mockRejectedValue(new Error("DB error"));
    const response = await POST(makeRequest(validBody));
    expect(response.status).toBe(500);
  });
});
