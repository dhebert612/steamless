import type { NextRequest } from "next/server";
import { GET } from "./route";

jest.mock("@crud", () => ({
  getCommentByUserId: jest.fn(),
}));

import { getCommentByUserId } from "@crud";

function makeRequest() {
  return new Request(
    "http://localhost:3000/api/comment/user/1"
  ) as NextRequest;
}

describe("GET /api/comment/user/[userId]", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns 400 when userId is not an integer", async () => {
    const response = await GET(makeRequest(), {
      params: Promise.resolve({ userId: "abc" }),
    });
    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.error).toContain("Invalid userId");
  });

  it("returns comments for a valid userId", async () => {
    const mockComments = [
      { id: 1, comment: "Love it", UserId: 1, GameId: 100 },
      { id: 3, comment: "Cool", UserId: 1, GameId: 200 },
    ];
    (getCommentByUserId as jest.Mock).mockResolvedValue(mockComments);

    const response = await GET(makeRequest(), {
      params: Promise.resolve({ userId: "1" }),
    });
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.comments).toEqual(mockComments);
    expect(getCommentByUserId).toHaveBeenCalledWith(1);
  });

  it("returns empty array when user has no comments", async () => {
    (getCommentByUserId as jest.Mock).mockResolvedValue([]);

    const response = await GET(makeRequest(), {
      params: Promise.resolve({ userId: "42" }),
    });
    const json = await response.json();
    expect(json.comments).toEqual([]);
  });

  it("returns 500 when getCommentByUserId throws", async () => {
    const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    (getCommentByUserId as jest.Mock).mockRejectedValue(
      new Error("DB error")
    );

    const response = await GET(makeRequest(), {
      params: Promise.resolve({ userId: "1" }),
    });
    expect(response.status).toBe(500);
    const json = await response.json();
    expect(json.error).toContain("Internal server error");
    consoleSpy.mockRestore();
  });
});
