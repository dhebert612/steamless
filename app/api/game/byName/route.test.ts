import { GET } from "./route";
import type { NextRequest } from "next/server";

jest.mock("@/lib/crud", () => ({
  getGamesByName: jest.fn(),
}));

jest.mock("next/cache", () => ({
  unstable_cache: jest.fn((fn, tags, options) => fn),
}));

import { getGamesByName } from "@/lib/crud";
import { unstable_cache } from "next/cache";

describe("GET /api/game/byName", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("returns games matching the search name", async () => {
    const mockGames = [
      { id: 1, name: "The Witcher 3" },
      { id: 2, name: "The Witcher 2" },
    ];
    (getGamesByName as jest.Mock).mockResolvedValue(mockGames);

    const request = new Request(
      "http://localhost:3000/api/game/byName?name=Witcher"
    ) as NextRequest;

    const response = await GET(request);
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.game).toEqual(mockGames);
    expect(getGamesByName).toHaveBeenCalledWith("Witcher");
  });

  it("returns empty array when no games match", async () => {
    (getGamesByName as jest.Mock).mockResolvedValue([]);

    const request = new Request(
      "http://localhost:3000/api/game/byName?name=NonexistentGame"
    ) as NextRequest;

    const response = await GET(request);
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.game).toEqual([]);
    expect(getGamesByName).toHaveBeenCalledWith("NonexistentGame");
  });

  it("searches with empty string when name param is not provided", async () => {
    const mockGames: unknown[] = [];
    (getGamesByName as jest.Mock).mockResolvedValue(mockGames);

    const request = new Request(
      "http://localhost:3000/api/game/byName"
    ) as NextRequest;

    const response = await GET(request);
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.game).toEqual(mockGames);
    expect(getGamesByName).toHaveBeenCalledWith("");
  });

  it("returns 500 error when database fails", async () => {
    const error = new Error("Database connection failed");
    (getGamesByName as jest.Mock).mockRejectedValue(error);

    const request = new Request(
      "http://localhost:3000/api/game/byName?name=Test"
    ) as NextRequest;

    const response = await GET(request);
    expect(response.status).toBe(500);
    const json = await response.json();
    expect(json.message).toContain("Server Error");
    expect(json.message).toContain("Database connection failed");
  });

  it("applies cache tag 'games-by-name' to cached requests", async () => {
    const mockGames = [{ id: 1, name: "Test Game" }];
    (getGamesByName as jest.Mock).mockResolvedValue(mockGames);

    const request = new Request(
      "http://localhost:3000/api/game/byName?name=Test"
    ) as NextRequest;

    const response = await GET(request);
    const json = await response.json();
    expect(json.cached).toBe(true);
    expect(getGamesByName).toHaveBeenCalled();
  });

  it("trims whitespace from search name parameter", async () => {
    const mockGames = [{ id: 1, name: "Test Game" }];
    (getGamesByName as jest.Mock).mockResolvedValue(mockGames);

    const request = new Request(
      "http://localhost:3000/api/game/byName?name=%20%20Witcher%20%20"
    ) as NextRequest;

    const response = await GET(request);
    expect(response.status).toBe(200);
    expect(getGamesByName).toHaveBeenCalledWith("Witcher");
  });

  it("returns uncached response when name is empty", async () => {
    const mockGames = [{ id: 1, name: "All Games" }];
    (getGamesByName as jest.Mock).mockResolvedValue(mockGames);

    const request = new Request(
      "http://localhost:3000/api/game/byName?name="
    ) as NextRequest;

    const response = await GET(request);
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.cached).toBeUndefined();
    expect(json.game).toEqual(mockGames);
  });

  it("adds cached flag only for non-empty search names", async () => {
    const mockGames = [{ id: 1, name: "Test" }];
    (getGamesByName as jest.Mock).mockResolvedValue(mockGames);

    const request = new Request(
      "http://localhost:3000/api/game/byName?name=Test"
    ) as NextRequest;

    const response = await GET(request);
    const json = await response.json();
    expect(json).toHaveProperty("cached");
    expect(json.cached).toBe(true);
  });

  it("caches with 30 day revalidation time", async () => {
    // Re-import the route to trigger unstable_cache call
    jest.resetModules();
    jest.doMock("@/lib/crud", () => ({
      getGamesByName: jest.fn(),
    }));
    jest.doMock("next/cache", () => ({
      unstable_cache: jest.fn((fn, tags, options) => fn),
    }));

    const { unstable_cache: mockCache } = await import("next/cache");
    await import("./route");

    expect(mockCache).toHaveBeenCalledWith(
      expect.any(Function),
      ["games-by-name"],
      { revalidate: 2592000 } // 30 * 24 * 60 * 60
    );
  });  
});
