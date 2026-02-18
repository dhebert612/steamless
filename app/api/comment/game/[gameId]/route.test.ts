import type { NextRequest } from "next/server";
import { GET } from "./route";

jest.mock("@crud", () => ({
  getCommentByGameId: jest.fn(),
}));

import { getCommentByGameId } from "@crud";

function makeRequest() {
  return new Request(
    "http://localhost:3000/api/comment/game/100"
  ) as NextRequest;
}

describe("GET /api/comment/game/[gameId]", () => {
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

  it("returns comments for a valid gameId", async () => {
    const mockComments = [
      {
        id: 1,
        comment: "Amazing!",
        UserId: 1,
        GameId: 100,
        User: { id: 1, username: "alice", profilePicture: "https://example.com/a.jpg" },
      },
      {
        id: 2,
        comment: "Pretty good",
        UserId: 2,
        GameId: 100,
        User: { id: 2, username: "bob", profilePicture: "https://example.com/b.jpg" },
      },
    ];
    (getCommentByGameId as jest.Mock).mockResolvedValue(mockComments);

    const response = await GET(makeRequest(), {
      params: Promise.resolve({ gameId: "100" }),
    });
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.comments).toEqual(mockComments);
    expect(getCommentByGameId).toHaveBeenCalledWith(100);
  });

  it("returns empty array when no comments for game", async () => {
    (getCommentByGameId as jest.Mock).mockResolvedValue([]);

    const response = await GET(makeRequest(), {
      params: Promise.resolve({ gameId: "999" }),
    });
    const json = await response.json();
    expect(json.comments).toEqual([]);
  });

  it("returns 500 when getCommentByGameId throws", async () => {
    const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    (getCommentByGameId as jest.Mock).mockRejectedValue(new Error("DB error"));

    const response = await GET(makeRequest(), {
      params: Promise.resolve({ gameId: "100" }),
    });
    expect(response.status).toBe(500);
    const json = await response.json();
    expect(json.error).toContain("Internal server error");
    consoleSpy.mockRestore();
  });
});
