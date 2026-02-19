import { GET, POST } from "./route";
import type { NextRequest } from "next/server";

jest.mock("@crud", () => ({
  upsertReview: jest.fn(),
  getReviews: jest.fn(),
}));

jest.mock("@/lib/session", () => ({
  getSession: jest.fn(),
}));

import { upsertReview, getReviews } from "@crud";
import { getSession } from "@/lib/session";

describe("GET /api/review", () => {
  it("returns all reviews", async () => {
    const mockReviews = [
      { id: 1, review: true, UserId: 1, GameId: 100 },
      { id: 2, review: false, UserId: 2, GameId: 200 },
    ];
    (getReviews as jest.Mock).mockResolvedValue(mockReviews);

    const response = await GET();
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.reviews).toEqual(mockReviews);
    expect(getReviews).toHaveBeenCalled();
  });

  it("returns empty array when no reviews exist", async () => {
    (getReviews as jest.Mock).mockResolvedValue([]);

    const response = await GET();
    const json = await response.json();
    expect(json.reviews).toEqual([]);
  });
});

describe("POST /api/review", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns 401 when user is not logged in", async () => {
    (getSession as jest.Mock).mockRejectedValue(new Error("Please login to create review."));

    const request = new Request(
      "http://localhost:3000/api/review?gameId=100&review=1"
    ) as NextRequest;

    const response = await POST(request);
    expect(response.status).toBe(401);
    const json = await response.json();
    expect(json.error).toBeDefined();
  });

  it("returns 401 when session has no userId", async () => {
    (getSession as jest.Mock).mockResolvedValue({ userId: undefined });

    const request = new Request(
      "http://localhost:3000/api/review?gameId=100&review=1"
    ) as NextRequest;

    const response = await POST(request);
    expect(response.status).toBe(400);
  });

  it("returns 400 when gameId is missing", async () => {
    (getSession as jest.Mock).mockResolvedValue({ userId: 1 });

    const request = new Request(
      "http://localhost:3000/api/review?review=1"
    ) as NextRequest;

    const response = await POST(request);
    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.error).toContain("Missing required parameters");
  });

  it("returns 400 when review is missing", async () => {
    (getSession as jest.Mock).mockResolvedValue({ userId: 1 });

    const request = new Request(
      "http://localhost:3000/api/review?gameId=100"
    ) as NextRequest;

    const response = await POST(request);
    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.error).toContain("Missing required parameters");
  });

  it("returns 400 when gameId is not an integer", async () => {
    (getSession as jest.Mock).mockResolvedValue({ userId: 1 });

    const request = new Request(
      "http://localhost:3000/api/review?gameId=abc&review=1"
    ) as NextRequest;

    const response = await POST(request);
    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.error).toContain("gameId must be an integer");
  });

  it("creates review and returns 201 on success (new review)", async () => {
    (getSession as jest.Mock).mockResolvedValue({ userId: 1 });
    (upsertReview as jest.Mock).mockResolvedValue({ created: true, reviewId: 123 });

    const request = new Request(
      "http://localhost:3000/api/review?gameId=100&review=1"
    ) as NextRequest;

    const response = await POST(request);
    expect(response.status).toBe(201);
    const json = await response.json();
    expect(json.success).toBe(true);
    expect(json.created).toBe(true);
    expect(json.reviewId).toBe(123);
    expect(json.message).toContain("created");
    expect(upsertReview).toHaveBeenCalledWith(true, 1, 100);
  });

  it("updates review and returns 200 on success (existing review)", async () => {
    (getSession as jest.Mock).mockResolvedValue({ userId: 1 });
    (upsertReview as jest.Mock).mockResolvedValue({ created: false, reviewId: 123 });

    const request = new Request(
      "http://localhost:3000/api/review?gameId=100&review=0"
    ) as NextRequest;

    const response = await POST(request);
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.success).toBe(true);
    expect(json.created).toBe(false);
    expect(json.reviewId).toBe(123);
    expect(json.message).toContain("updated");
    expect(upsertReview).toHaveBeenCalledWith(false, 1, 100);
  });

  it("returns 500 when upsertReview throws", async () => {
    const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    (getSession as jest.Mock).mockResolvedValue({ userId: 1 });
    (upsertReview as jest.Mock).mockRejectedValue(new Error("DB error"));

    const request = new Request(
      "http://localhost:3000/api/review?gameId=100&review=1"
    ) as NextRequest;

    const response = await POST(request);
    expect(response.status).toBe(500);
    const json = await response.json();
    expect(json.error).toContain("Internal server error");
    consoleSpy.mockRestore();
  });
});