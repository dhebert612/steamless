import type { NextRequest } from "next/server";
import { GET } from "./route";

jest.mock("@crud", () => ({
  getReviewByGameId: jest.fn(),
}));

import { getReviewByGameId } from "@crud";

function makeRequest() {
  return new Request(
    "http://localhost:3000/api/review/game/100"
  ) as NextRequest;
}

describe("GET /api/review/game/[gameId]", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns 400 when gameId is not an integer", async () => {
    const response = await GET(makeRequest(), {
      params: Promise.resolve({ gameId: "abc" }),
    });
    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.error).toContain("Invalid gameId");
  });

  it("returns reviews for a valid gameId", async () => {
    const mockReviews = [
      {
        id: 1,
        review: true,
        UserId: 1,
        GameId: 100,
      },
      {
        id: 2,
        review: false,
        UserId: 2,
        GameId: 100,
      },
    ];
    (getReviewByGameId as jest.Mock).mockResolvedValue(mockReviews);

    const response = await GET(makeRequest(), {
      params: Promise.resolve({ gameId: "100" }),
    });
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.review).toEqual(mockReviews);
    expect(getReviewByGameId).toHaveBeenCalledWith(100);
  });

  it("returns empty array when no reviews for game", async () => {
    (getReviewByGameId as jest.Mock).mockResolvedValue([]);

    const response = await GET(makeRequest(), {
      params: Promise.resolve({ gameId: "999" }),
    });
    const json = await response.json();
    expect(json.review).toEqual([]);
  });

  it("returns 500 when getReviewByGameId throws", async () => {
    const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    (getReviewByGameId as jest.Mock).mockRejectedValue(new Error("DB error"));

    const response = await GET(makeRequest(), {
      params: Promise.resolve({ gameId: "100" }),
    });
    expect(response.status).toBe(500);
    const json = await response.json();
    expect(json.error).toContain("Internal server error");
    consoleSpy.mockRestore();
  });
});
