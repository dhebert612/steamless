import { GET, POST } from "./route";
import type { NextRequest } from "next/server";

jest.mock("@crud", () => ({
  createComment: jest.fn(),
  getComments: jest.fn(),
  getUserById: jest.fn(),
}));

jest.mock("@/lib/session", () => ({
  getSession: jest.fn(),
}));

import { createComment, getComments, getUserById } from "@crud";
import { getSession } from "@/lib/session";

describe("GET /api/comment", () => {
  it("returns all comments", async () => {
    const mockComments = [
      { id: 1, comment: "Great game!", UserId: 1, GameId: 100 },
      { id: 2, comment: "Not bad", UserId: 2, GameId: 200 },
    ];
    (getComments as jest.Mock).mockResolvedValue(mockComments);

    const response = await GET();
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.comments).toEqual(mockComments);
    expect(getComments).toHaveBeenCalled();
  });

  it("returns empty array when no comments exist", async () => {
    (getComments as jest.Mock).mockResolvedValue([]);

    const response = await GET();
    const json = await response.json();
    expect(json.comments).toEqual([]);
  });
});

describe("POST /api/comment", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns 401 when user is not logged in", async () => {
    (getSession as jest.Mock).mockRejectedValue(new Error("Please login to create comment."));

    const request = new Request(
      "http://localhost:3000/api/comment?gameId=100&comment=Hello"
    ) as NextRequest;

    const response = await POST(request);
    expect(response.status).toBe(401);
    const json = await response.json();
    expect(json.error).toBeDefined();
  });

  it("returns 401 when session has no userId", async () => {
    (getSession as jest.Mock).mockResolvedValue({ userId: undefined });

    const request = new Request(
      "http://localhost:3000/api/comment?gameId=100&comment=Hello"
    ) as NextRequest;

    const response = await POST(request);
    expect(response.status).toBe(400);
  });

  it("returns 400 when gameId is missing", async () => {
    (getSession as jest.Mock).mockResolvedValue({ userId: 1 });

    const request = new Request(
      "http://localhost:3000/api/comment?comment=Hello"
    ) as NextRequest;

    const response = await POST(request);
    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.error).toContain("Missing required parameters");
  });

  it("returns 400 when comment is missing", async () => {
    (getSession as jest.Mock).mockResolvedValue({ userId: 1 });

    const request = new Request(
      "http://localhost:3000/api/comment?gameId=100"
    ) as NextRequest;

    const response = await POST(request);
    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.error).toContain("Missing required parameters");
  });

  it("returns 400 when gameId is not an integer", async () => {
    (getSession as jest.Mock).mockResolvedValue({ userId: 1 });

    const request = new Request(
      "http://localhost:3000/api/comment?gameId=abc&comment=Hello"
    ) as NextRequest;

    const response = await POST(request);
    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.error).toContain("gameId must be an integer");
  });

  it("creates comment and returns 201 on success", async () => {
    (getSession as jest.Mock).mockResolvedValue({ userId: 1 });
    (getUserById as jest.Mock).mockResolvedValue({ id: 1, username: "testuser" });
    (createComment as jest.Mock).mockResolvedValue(undefined);

    const request = new Request(
      "http://localhost:3000/api/comment?gameId=100&comment=Great%20game"
    ) as NextRequest;

    const response = await POST(request);
    expect(response.status).toBe(201);
    const json = await response.json();
    expect(json.success).toBe(true);
    expect(createComment).toHaveBeenCalledWith("Great game", 1, 100);
  });

  it("returns 500 when createComment throws", async () => {
    const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    (getSession as jest.Mock).mockResolvedValue({ userId: 1 });
    (getUserById as jest.Mock).mockResolvedValue({ id: 1, username: "testuser" });
    (createComment as jest.Mock).mockRejectedValue(new Error("DB error"));

    const request = new Request(
      "http://localhost:3000/api/comment?gameId=100&comment=Hello"
    ) as NextRequest;

    const response = await POST(request);
    expect(response.status).toBe(500);
    const json = await response.json();
    expect(json.error).toContain("Internal server error");
    consoleSpy.mockRestore();
  });
});