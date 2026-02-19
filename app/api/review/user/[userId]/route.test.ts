import { GET } from "./route";
import type { NextRequest } from "next/server";

jest.mock("@crud", () => ({
  getReviewByUserId: jest.fn(),
}));

import { getReviewByUserId } from "@crud";

describe("GET /api/review/user/[userId]", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns reviews for valid userId", async () => {
    const mockReviews = [
      { id: 1, review: true, UserId: 1, GameId: 100 },
      { id: 2, review: false, UserId: 1, GameId: 200 },
    ];
    (getReviewByUserId as jest.Mock).mockResolvedValue(mockReviews);

    const request = new Request(
      "http://localhost:3000/api/review/user/1"
    ) as NextRequest;

    const params = { userId: "1" };
    const response = await GET(request, { params: Promise.resolve(params) });

    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.review).toEqual(mockReviews);
    expect(getReviewByUserId).toHaveBeenCalledWith(1);
  });

  it("returns empty array when no reviews exist for user", async () => {
    (getReviewByUserId as jest.Mock).mockResolvedValue([]);

    const request = new Request(
      "http://localhost:3000/api/review/user/1"
    ) as NextRequest;

    const params = { userId: "1" };
    const response = await GET(request, { params: Promise.resolve(params) });

    const json = await response.json();
    expect(json.review).toEqual([]);
    expect(getReviewByUserId).toHaveBeenCalledWith(1);
  });

  it("returns 400 when userId is not an integer", async () => {
    const request = new Request(
      "http://localhost:3000/api/review/user/abc"
    ) as NextRequest;

    const params = { userId: "abc" };
    const response = await GET(request, { params: Promise.resolve(params) });

    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.error).toBe("Invalid userId");
    expect(getReviewByUserId).not.toHaveBeenCalled();
  });

  it("returns 500 when getReviewByUserId throws an error", async () => {
    const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    (getReviewByUserId as jest.Mock).mockRejectedValue(new Error("Database error"));

    const request = new Request(
      "http://localhost:3000/api/review/user/1"
    ) as NextRequest;

    const params = { userId: "1" };
    const response = await GET(request, { params: Promise.resolve(params) });

    expect(response.status).toBe(500);
    const json = await response.json();
    expect(json.error).toBe("Internal server error");
    expect(getReviewByUserId).toHaveBeenCalledWith(1);

    consoleSpy.mockRestore();
  });
});