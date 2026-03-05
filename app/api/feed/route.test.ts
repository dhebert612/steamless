import { GET } from "./route";
import type { NextRequest } from "next/server";

jest.mock("@crud", () => ({
  getFeed: jest.fn(),
}));

jest.mock("@/lib/session", () => ({
  getSession: jest.fn(),
}));

jest.mock("@/lib/steam-api", () => ({
  getSteamFriendList: jest.fn(),
}));

jest.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findMany: jest.fn(),
    },
  },
}));

import { getFeed } from "@crud";
import { getSession } from "@/lib/session";
import { getSteamFriendList } from "@/lib/steam-api";
import { prisma } from "@/lib/prisma";

describe("GET /api/feed", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns 401 when user is not authenticated", async () => {
    (getSession as jest.Mock).mockResolvedValue({ userId: undefined, steamId: undefined });

    const request = new Request("http://localhost:3000/api/feed") as NextRequest;

    const response = await GET(request);
    expect(response.status).toBe(401);
    const json = await response.json();
    expect(json.error).toBe("Not authenticated");
  });

  it("returns 401 when userId is missing", async () => {
    (getSession as jest.Mock).mockResolvedValue({ userId: undefined, steamId: "12345" });

    const request = new Request("http://localhost:3000/api/feed") as NextRequest;

    const response = await GET(request);
    expect(response.status).toBe(401);
    const json = await response.json();
    expect(json.error).toBe("Not authenticated");
  });

  it("returns 401 when steamId is missing", async () => {
    (getSession as jest.Mock).mockResolvedValue({ userId: 1, steamId: undefined });

    const request = new Request("http://localhost:3000/api/feed") as NextRequest;

    const response = await GET(request);
    expect(response.status).toBe(401);
    const json = await response.json();
    expect(json.error).toBe("Not authenticated");
  });

  it("returns empty feed when user has no Steam friends", async () => {
    (getSession as jest.Mock).mockResolvedValue({ userId: 1, steamId: "12345" });
    (getSteamFriendList as jest.Mock).mockResolvedValue([]);

    const request = new Request("http://localhost:3000/api/feed") as NextRequest;

    const response = await GET(request);
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.items).toEqual([]);
    expect(json.hasMore).toBe(false);
  });

  it("returns empty feed when Steam friends returns null", async () => {
    (getSession as jest.Mock).mockResolvedValue({ userId: 1, steamId: "12345" });
    (getSteamFriendList as jest.Mock).mockResolvedValue(null);

    const request = new Request("http://localhost:3000/api/feed") as NextRequest;

    const response = await GET(request);
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.items).toEqual([]);
    expect(json.hasMore).toBe(false);
  });

  it("returns empty feed when no friends have local accounts", async () => {
    (getSession as jest.Mock).mockResolvedValue({ userId: 1, steamId: "12345" });
    (getSteamFriendList as jest.Mock).mockResolvedValue([
      { steamid: "friend1" },
      { steamid: "friend2" },
    ]);
    (prisma.user.findMany as jest.Mock).mockResolvedValue([]);

    const request = new Request("http://localhost:3000/api/feed") as NextRequest;

    const response = await GET(request);
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.items).toEqual([]);
    expect(json.hasMore).toBe(false);
  });

  it("returns feed items from friends with local accounts", async () => {
    const mockFeedItems = [
      {
        type: "review",
        id: 1,
        userId: 2,
        username: "friend1",
        profilePicture: "http://example.com/avatar.jpg",
        review: true,
        gameId: 100,
        gameName: "Test Game",
        createdAt: new Date().toISOString(),
      },
      {
        type: "comment",
        id: 2,
        userId: 3,
        username: "friend2",
        profilePicture: null,
        comment: "Great game!",
        gameId: 101,
        gameName: "Another Game",
        createdAt: new Date().toISOString(),
      },
    ];

    (getSession as jest.Mock).mockResolvedValue({ userId: 1, steamId: "12345" });
    (getSteamFriendList as jest.Mock).mockResolvedValue([
      { steamid: "friend1steam" },
      { steamid: "friend2steam" },
    ]);
    (prisma.user.findMany as jest.Mock).mockResolvedValue([
      { id: 2 },
      { id: 3 },
    ]);
    (getFeed as jest.Mock).mockResolvedValue({ items: mockFeedItems, hasMore: true });

    const request = new Request("http://localhost:3000/api/feed?page=1&total=12") as NextRequest;

    const response = await GET(request);
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.items).toEqual(mockFeedItems);
    expect(json.hasMore).toBe(true);
    expect(getFeed).toHaveBeenCalledWith([2, 3], 1, 12);
  });

  it("uses default pagination values when not provided", async () => {
    (getSession as jest.Mock).mockResolvedValue({ userId: 1, steamId: "12345" });
    (getSteamFriendList as jest.Mock).mockResolvedValue([{ steamid: "friend1steam" }]);
    (prisma.user.findMany as jest.Mock).mockResolvedValue([{ id: 2 }]);
    (getFeed as jest.Mock).mockResolvedValue({ items: [], hasMore: false });

    const request = new Request("http://localhost:3000/api/feed") as NextRequest;

    await GET(request);
    expect(getFeed).toHaveBeenCalledWith([2], 1, 12);
  });

  it("clamps page to minimum of 1", async () => {
    (getSession as jest.Mock).mockResolvedValue({ userId: 1, steamId: "12345" });
    (getSteamFriendList as jest.Mock).mockResolvedValue([{ steamid: "friend1steam" }]);
    (prisma.user.findMany as jest.Mock).mockResolvedValue([{ id: 2 }]);
    (getFeed as jest.Mock).mockResolvedValue({ items: [], hasMore: false });

    const request = new Request("http://localhost:3000/api/feed?page=-5") as NextRequest;

    await GET(request);
    expect(getFeed).toHaveBeenCalledWith([2], 1, 12);
  });

  it("clamps total to maximum of 50", async () => {
    (getSession as jest.Mock).mockResolvedValue({ userId: 1, steamId: "12345" });
    (getSteamFriendList as jest.Mock).mockResolvedValue([{ steamid: "friend1steam" }]);
    (prisma.user.findMany as jest.Mock).mockResolvedValue([{ id: 2 }]);
    (getFeed as jest.Mock).mockResolvedValue({ items: [], hasMore: false });

    const request = new Request("http://localhost:3000/api/feed?total=100") as NextRequest;

    await GET(request);
    expect(getFeed).toHaveBeenCalledWith([2], 1, 50);
  });

  it("clamps total to minimum of 1", async () => {
    (getSession as jest.Mock).mockResolvedValue({ userId: 1, steamId: "12345" });
    (getSteamFriendList as jest.Mock).mockResolvedValue([{ steamid: "friend1steam" }]);
    (prisma.user.findMany as jest.Mock).mockResolvedValue([{ id: 2 }]);
    (getFeed as jest.Mock).mockResolvedValue({ items: [], hasMore: false });

    const request = new Request("http://localhost:3000/api/feed?total=-5") as NextRequest;

    await GET(request);
    expect(getFeed).toHaveBeenCalledWith([2], 1, 1);
  });

  it("handles pagination correctly", async () => {
    (getSession as jest.Mock).mockResolvedValue({ userId: 1, steamId: "12345" });
    (getSteamFriendList as jest.Mock).mockResolvedValue([{ steamid: "friend1steam" }]);
    (prisma.user.findMany as jest.Mock).mockResolvedValue([{ id: 2 }]);
    (getFeed as jest.Mock).mockResolvedValue({ items: [], hasMore: false });

    const request = new Request("http://localhost:3000/api/feed?page=3&total=10") as NextRequest;

    await GET(request);
    expect(getFeed).toHaveBeenCalledWith([2], 3, 10);
  });

  it("queries prisma with correct steam IDs", async () => {
    (getSession as jest.Mock).mockResolvedValue({ userId: 1, steamId: "12345" });
    (getSteamFriendList as jest.Mock).mockResolvedValue([
      { steamid: "steam1" },
      { steamid: "steam2" },
      { steamid: "steam3" },
    ]);
    (prisma.user.findMany as jest.Mock).mockResolvedValue([{ id: 2 }]);
    (getFeed as jest.Mock).mockResolvedValue({ items: [], hasMore: false });

    const request = new Request("http://localhost:3000/api/feed") as NextRequest;

    await GET(request);
    expect(prisma.user.findMany).toHaveBeenCalledWith({
      where: { steamId: { in: ["steam1", "steam2", "steam3"] } },
      select: { id: true },
    });
  });
});
