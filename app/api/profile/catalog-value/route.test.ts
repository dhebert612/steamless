import type { NextRequest } from "next/server";
import { GET } from "./route";

jest.mock("@/lib/steam-api", () => ({
  getSteamOwnedGames: jest.fn(),
}));

jest.mock("@/lib/prisma", () => ({
  prisma: {
    game: {
      findMany: jest.fn(),
    },
  },
}));

import { getSteamOwnedGames } from "@/lib/steam-api";
import { prisma } from "@/lib/prisma";

function makeRequest(query: string) {
  return new Request(
    `http://localhost:3000/api/profile/catalog-value${query}`
  ) as NextRequest;
}

describe("GET /api/profile/catalog-value", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("returns 400 when steamId is missing", async () => {
    const response = await GET(makeRequest(""));
    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.error).toBe("steamId required");
  });

  it("returns zero value when getSteamOwnedGames returns null", async () => {
    (getSteamOwnedGames as jest.Mock).mockResolvedValue(null);

    const response = await GET(makeRequest("?steamId=76561197960435530"));
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json).toEqual({ totalValue: 0, gameCount: 0, pricedGameCount: 0 });

    const cacheHeader = response.headers.get("Cache-Control");
    expect(cacheHeader).toBe("private, max-age=300");
  });

  it("returns zero value when getSteamOwnedGames returns empty array", async () => {
    (getSteamOwnedGames as jest.Mock).mockResolvedValue([]);

    const response = await GET(makeRequest("?steamId=76561197960435530"));
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json).toEqual({ totalValue: 0, gameCount: 0, pricedGameCount: 0 });

    const cacheHeader = response.headers.get("Cache-Control");
    expect(cacheHeader).toBe("private, max-age=300");
  });

  it("passes correct appIds to prisma and sums only positive prices", async () => {
    (getSteamOwnedGames as jest.Mock).mockResolvedValue([
      { appid: 730, name: "CS2", playtime_forever: 1200 },
      { appid: 570, name: "Dota 2", playtime_forever: 500 },
      { appid: 440, name: "TF2", playtime_forever: 300 },
    ]);
    (prisma.game.findMany as jest.Mock).mockResolvedValue([
      { id: 730, price: 14.99 },
      { id: 570, price: 0 },
    ]);

    const response = await GET(makeRequest("?steamId=76561197960435530"));
    expect(response.status).toBe(200);
    const json = await response.json();

    // Verify prisma was called with correct appIds
    expect(prisma.game.findMany).toHaveBeenCalledWith({
      where: { id: { in: [730, 570, 440] } },
      select: { id: true, price: true },
    });

    // totalValue should only include positive prices (14.99), not zero (570)
    expect(json.totalValue).toBe(14.99);
    // gameCount is owned.length (3), pricedGameCount is gamesWithPrice.length (2)
    expect(json.gameCount).toBe(3);
    expect(json.pricedGameCount).toBe(2);

    const cacheHeader = response.headers.get("Cache-Control");
    expect(cacheHeader).toBe(
      "private, max-age=300, stale-while-revalidate=600"
    );
  });

  it("excludes negative prices from total", async () => {
    (getSteamOwnedGames as jest.Mock).mockResolvedValue([
      { appid: 1, name: "Game A", playtime_forever: 10 },
      { appid: 2, name: "Game B", playtime_forever: 20 },
    ]);
    (prisma.game.findMany as jest.Mock).mockResolvedValue([
      { id: 1, price: 9.99 },
      { id: 2, price: -5 },
    ]);

    const response = await GET(makeRequest("?steamId=76561197960435530"));
    const json = await response.json();

    // Negative prices must not be included
    expect(json.totalValue).toBe(9.99);
    expect(json.gameCount).toBe(2);
    expect(json.pricedGameCount).toBe(2);
  });

  it("rounds totalValue to two decimal places", async () => {
    (getSteamOwnedGames as jest.Mock).mockResolvedValue([
      { appid: 1, name: "Game A", playtime_forever: 10 },
      { appid: 2, name: "Game B", playtime_forever: 20 },
      { appid: 3, name: "Game C", playtime_forever: 30 },
    ]);
    (prisma.game.findMany as jest.Mock).mockResolvedValue([
      { id: 1, price: 10.333 },
      { id: 2, price: 10.333 },
      { id: 3, price: 10.333 },
    ]);

    const response = await GET(makeRequest("?steamId=76561197960435530"));
    const json = await response.json();

    // 10.333 + 10.333 + 10.333 = 30.999 -> Math.round(30.999 * 100) / 100 = 31
    expect(json.totalValue).toBe(31);
  });

  it("sums multiple paid games correctly", async () => {
    (getSteamOwnedGames as jest.Mock).mockResolvedValue([
      { appid: 730, name: "CS2", playtime_forever: 1200 },
      { appid: 123, name: "Paid Game", playtime_forever: 100 },
    ]);
    (prisma.game.findMany as jest.Mock).mockResolvedValue([
      { id: 730, price: 15.0 },
      { id: 123, price: 29.99 },
    ]);

    const response = await GET(makeRequest("?steamId=76561197960435530"));
    const json = await response.json();

    expect(json.totalValue).toBe(44.99);
    expect(json.gameCount).toBe(2);
    expect(json.pricedGameCount).toBe(2);
  });

  it("returns 500 and logs error when getSteamOwnedGames throws", async () => {
    const error = new Error("Steam API down");
    (getSteamOwnedGames as jest.Mock).mockRejectedValue(error);

    const response = await GET(makeRequest("?steamId=76561197960435530"));
    expect(response.status).toBe(500);
    const json = await response.json();
    expect(json.error).toBe("Failed to fetch catalog value");

    expect(console.error).toHaveBeenCalledWith(
      "Catalog value API failed:",
      error
    );
  });

  it("returns 500 and logs error when prisma throws", async () => {
    (getSteamOwnedGames as jest.Mock).mockResolvedValue([
      { appid: 730, name: "CS2", playtime_forever: 1200 },
    ]);
    const error = new Error("DB connection failed");
    (prisma.game.findMany as jest.Mock).mockRejectedValue(error);

    const response = await GET(makeRequest("?steamId=76561197960435530"));
    expect(response.status).toBe(500);
    const json = await response.json();
    expect(json.error).toBe("Failed to fetch catalog value");

    expect(console.error).toHaveBeenCalledWith(
      "Catalog value API failed:",
      error
    );
  });

  it("returns zero totalValue when all games have zero price", async () => {
    (getSteamOwnedGames as jest.Mock).mockResolvedValue([
      { appid: 570, name: "Dota 2", playtime_forever: 500 },
      { appid: 440, name: "TF2", playtime_forever: 300 },
    ]);
    (prisma.game.findMany as jest.Mock).mockResolvedValue([
      { id: 570, price: 0 },
      { id: 440, price: 0 },
    ]);

    const response = await GET(makeRequest("?steamId=76561197960435530"));
    const json = await response.json();

    expect(json.totalValue).toBe(0);
    expect(json.gameCount).toBe(2);
    expect(json.pricedGameCount).toBe(2);
  });

  it("handles single game with positive price", async () => {
    (getSteamOwnedGames as jest.Mock).mockResolvedValue([
      { appid: 100, name: "Solo Game", playtime_forever: 50 },
    ]);
    (prisma.game.findMany as jest.Mock).mockResolvedValue([
      { id: 100, price: 19.99 },
    ]);

    const response = await GET(makeRequest("?steamId=76561197960435530"));
    const json = await response.json();

    // With a single game, totalValue += p should equal exactly p
    expect(json.totalValue).toBe(19.99);
    expect(json.gameCount).toBe(1);
    expect(json.pricedGameCount).toBe(1);
  });
});
