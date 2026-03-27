import { GET } from "./route";
import type { NextRequest } from "next/server";

jest.mock("@/lib/crud", () => ({
  getGames: jest.fn(),
}));

jest.mock("@/lib/steam-api", () => ({
  getSteamPrice: jest.fn().mockResolvedValue(null),
}));

jest.mock("@/lib/currency-session", () => ({
  getEffectiveCurrency: jest.fn().mockResolvedValue("us"),
}));

jest.mock("@/lib/currency-rates", () => ({
  toUsd: jest.fn().mockResolvedValue(null),
  getRateToUsd: jest.fn().mockResolvedValue(1),
}));

import { getGames } from "@/lib/crud";

function createMockRequest(url: string): NextRequest {
  const request = new Request(url) as NextRequest & { cookies: { get: jest.Mock } };
  request.cookies = { get: jest.fn().mockReturnValue(undefined) };
  return request;
}

describe("GET /api/game", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("returns games with valid page and pageSize parameters", async () => {
    const mockGames = [
      { id: 1, name: "Game 1", price: 19.99, releaseDate: "2020-01-01", developers: "Dev1", publisher: "Pub1", genres: "Action" },
      { id: 2, name: "Game 2", price: 29.99, releaseDate: "2021-01-01", developers: "Dev2", publisher: "Pub2", genres: "RPG" },
    ];
    (getGames as jest.Mock).mockResolvedValue(mockGames);

    const request = createMockRequest(
      "http://localhost:3000/api/game?page=1&pageSize=12"
    ) as NextRequest;

    const response = await GET(request);
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.games).toEqual(
      mockGames.map((g) => ({ ...g, priceFormatted: expect.any(String) }))
    );
    expect(getGames).toHaveBeenCalledWith(1, 12, undefined, undefined, undefined);
  });

  it("returns 400 when page parameter is missing", async () => {
    const request = createMockRequest(
      "http://localhost:3000/api/game?pageSize=12"
    ) as NextRequest;

    const response = await GET(request);
    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.error).toBe("Missing required parameters");
  });

  it("returns 400 when pageSize parameter is missing", async () => {
    const request = createMockRequest(
      "http://localhost:3000/api/game?page=1"
    ) as NextRequest;

    const response = await GET(request);
    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.error).toBe("Missing required parameters");
  });

  it("includes searchQuery when provided", async () => {
    const mockGames = [
      { id: 1, name: "The Witcher 3", price: 39.99, releaseDate: "2015-05-19", developers: "CD Projekt Red", publisher: "CD Projekt", genres: "RPG" },
    ];
    (getGames as jest.Mock).mockResolvedValue(mockGames);

    const request = createMockRequest(
      "http://localhost:3000/api/game?page=1&pageSize=12&searchQuery=Witcher"
    ) as NextRequest;

    const response = await GET(request);
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(getGames).toHaveBeenCalledWith(1, 12, "Witcher", undefined, undefined);
    expect(json.games).toEqual(
      mockGames.map((g) => ({ ...g, priceFormatted: expect.any(String) }))
    );
  });

  it("includes sortBy when provided", async () => {
    const mockGames: unknown[] = [];
    (getGames as jest.Mock).mockResolvedValue(mockGames);

    const request = createMockRequest(
      "http://localhost:3000/api/game?page=1&pageSize=12&sortBy=price_asc"
    ) as NextRequest;

    const response = await GET(request);
    expect(response.status).toBe(200);
    expect(getGames).toHaveBeenCalledWith(1, 12, undefined, undefined, "price_asc");
  });

  it("parses genres filter correctly", async () => {
    const mockGames: unknown[] = [];
    (getGames as jest.Mock).mockResolvedValue(mockGames);

    const request = createMockRequest(
      "http://localhost:3000/api/game?page=1&pageSize=12&genres=%5B%22action%22%2C%22rpg%22%5D"
    ) as NextRequest;

    const response = await GET(request);
    expect(response.status).toBe(200);
    expect(getGames).toHaveBeenCalledWith(
      1,
      12,
      undefined,
      { genres: ["action", "rpg"] },
      undefined
    );
  });

  it("returns 400 when genres JSON is invalid", async () => {
    const request = createMockRequest(
      "http://localhost:3000/api/game?page=1&pageSize=12&genres=invalid-json"
    ) as NextRequest;

    const response = await GET(request);
    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.error).toBe("Invalid genres parameter");
  });

  it("parses tags filter correctly", async () => {
    const mockGames: unknown[] = [];
    (getGames as jest.Mock).mockResolvedValue(mockGames);

    const request = createMockRequest(
      "http://localhost:3000/api/game?page=1&pageSize=12&tags=%5B%22singleplayer%22%2C%22multiplayer%22%5D"
    ) as NextRequest;

    const response = await GET(request);
    expect(response.status).toBe(200);
    expect(getGames).toHaveBeenCalledWith(
      1,
      12,
      undefined,
      { tags: ["singleplayer", "multiplayer"] },
      undefined
    );
  });

  it("returns 400 when tags JSON is invalid", async () => {
    const request = createMockRequest(
      "http://localhost:3000/api/game?page=1&pageSize=12&tags=invalid-json"
    ) as NextRequest;

    const response = await GET(request);
    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.error).toBe("Invalid tags parameter");
  });

  it("parses price range filter correctly", async () => {
    const mockGames: unknown[] = [];
    (getGames as jest.Mock).mockResolvedValue(mockGames);

    const request = createMockRequest(
      "http://localhost:3000/api/game?page=1&pageSize=12&priceMin=10&priceMax=30"
    ) as NextRequest;

    const response = await GET(request);
    expect(response.status).toBe(200);
    expect(getGames).toHaveBeenCalledWith(
      1,
      12,
      undefined,
      { priceRange: { min: 10, max: 30 } },
      undefined
    );
  });

  it("includes all filters when provided together", async () => {
    const mockGames: unknown[] = [];
    (getGames as jest.Mock).mockResolvedValue(mockGames);

    const request = createMockRequest(
      "http://localhost:3000/api/game?page=2&pageSize=20&searchQuery=action&sortBy=price_desc&genres=%5B%22action%22%5D&tags=%5B%22multiplayer%22%5D&priceMin=5&priceMax=50"
    ) as NextRequest;

    const response = await GET(request);
    expect(response.status).toBe(200);
    expect(getGames).toHaveBeenCalledWith(
      2,
      20,
      "action",
      {
        genres: ["action"],
        tags: ["multiplayer"],
        priceRange: { min: 5, max: 50 },
      },
      "price_desc"
    );
  });

  it("returns empty array when no games match filters", async () => {
    (getGames as jest.Mock).mockResolvedValue([]);

    const request = createMockRequest(
      "http://localhost:3000/api/game?page=1&pageSize=12&searchQuery=NonexistentGame"
    ) as NextRequest;

    const response = await GET(request);
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.games).toEqual([]);
  });

  it("handles database errors gracefully", async () => {
    const error = new Error("Database connection failed");
    (getGames as jest.Mock).mockRejectedValue(error);

    const request = createMockRequest(
      "http://localhost:3000/api/game?page=1&pageSize=12"
    ) as NextRequest;

    const response = await GET(request);
    expect(response.status).toBe(500);
  });
});
