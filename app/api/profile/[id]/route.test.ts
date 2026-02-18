import type { NextRequest } from "next/server";
import { GET } from "./route";

jest.mock("@crud", () => ({
  getUserById: jest.fn(),
  getCommentByUserId: jest.fn(),
  getReviewByUserId: jest.fn(),
}));

import { getUserById, getCommentByUserId, getReviewByUserId } from "@crud";

function makeRequest() {
  return new Request("http://localhost:3000/api/profile/1") as NextRequest;
}

describe("GET /api/profile/[id]", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns 400 when id is not an integer", async () => {
    const response = await GET(makeRequest(), {
      params: Promise.resolve({ id: "abc" }),
    });
    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.error).toContain("Invalid user ID");
  });

  it("returns 404 when user does not exist", async () => {
    (getUserById as jest.Mock).mockResolvedValue(null);

    const response = await GET(makeRequest(), {
      params: Promise.resolve({ id: "999" }),
    });
    expect(response.status).toBe(404);
    const json = await response.json();
    expect(json.error).toContain("User not found");
  });

  it("returns user profile with comments and reviews on success", async () => {
    (getUserById as jest.Mock).mockResolvedValue({
      id: 1,
      username: "TestUser",
      steamId: "76561197960435530",
      profilePicture: "https://example.com/avatar.jpg",
      bio: "Hello world",
    });
    (getCommentByUserId as jest.Mock).mockResolvedValue([
      { id: 1, comment: "Great game!", UserId: 1, GameId: 100 },
      { id: 2, comment: "Nice", UserId: 1, GameId: 200 },
    ]);
    (getReviewByUserId as jest.Mock).mockResolvedValue([
      { id: 1, review: true, UserId: 1, GameId: 100 },
    ]);

    const response = await GET(makeRequest(), {
      params: Promise.resolve({ id: "1" }),
    });
    expect(response.status).toBe(200);
    const json = await response.json();

    expect(json.user).toEqual({
      id: 1,
      username: "TestUser",
      steamId: "76561197960435530",
      profilePicture: "https://example.com/avatar.jpg",
      bio: "Hello world",
    });
    expect(json.stats.commentCount).toBe(2);
    expect(json.stats.reviewCount).toBe(1);
    expect(json.comments).toHaveLength(2);
    expect(json.reviews).toHaveLength(1);
  });

  it("returns empty arrays when user has no activity", async () => {
    (getUserById as jest.Mock).mockResolvedValue({
      id: 2,
      username: "NewUser",
      steamId: null,
      profilePicture: null,
      bio: null,
    });
    (getCommentByUserId as jest.Mock).mockResolvedValue([]);
    (getReviewByUserId as jest.Mock).mockResolvedValue([]);

    const response = await GET(makeRequest(), {
      params: Promise.resolve({ id: "2" }),
    });
    expect(response.status).toBe(200);
    const json = await response.json();

    expect(json.user.bio).toBeNull();
    expect(json.stats.commentCount).toBe(0);
    expect(json.stats.reviewCount).toBe(0);
    expect(json.comments).toEqual([]);
    expect(json.reviews).toEqual([]);
  });
});
