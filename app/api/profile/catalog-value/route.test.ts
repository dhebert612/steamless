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
  });

  it("returns 400 when steamId is missing", async () => {
    const response = await GET(makeRequest(""));
    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.error).toContain("steamId required");
  });

  it("returns zero value when no games owned", async () => {
    (getSteamOwnedGames as jest.Mock).mockResolvedValue(null);

    const response = await GET(makeRequest("?steamId=76561197960435530"));
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json).toEqual({ totalValue: 0, gameCount: 0, pricedGameCount: 0 });
  });

  it("returns total value from catalog prices", async () => {
    (getSteamOwnedGames as jest.Mock).mockResolvedValue([
      { appid: 730, name: "CS2", playtime_forever: 1200 },
      { appid: 570, name: "Dota 2", playtime_forever: 500 },
    ]);
    (prisma.game.findMany as jest.Mock).mockResolvedValue([
      { id: 730, price: 0 },
      { id: 570, price: 0 },
    ]);

    const response = await GET(makeRequest("?steamId=76561197960435530"));
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.totalValue).toBe(0);
    expect(json.gameCount).toBe(2);
    expect(json.pricedGameCount).toBe(2);
  });

  it("sums prices for paid games in catalog", async () => {
    (getSteamOwnedGames as jest.Mock).mockResolvedValue([
      { appid: 730, name: "CS2", playtime_forever: 1200 },
      { appid: 123, name: "Paid Game", playtime_forever: 100 },
    ]);
    (prisma.game.findMany as jest.Mock).mockResolvedValue([
      { id: 730, price: 0 },
      { id: 123, price: 29.99 },
    ]);

    const response = await GET(makeRequest("?steamId=76561197960435530"));
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.totalValue).toBe(29.99);
    expect(json.gameCount).toBe(2);
    expect(json.pricedGameCount).toBe(2);
  });
});
