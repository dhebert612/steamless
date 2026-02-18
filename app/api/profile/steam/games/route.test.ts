import type { NextRequest } from "next/server";
import { GET } from "./route";

jest.mock("@/lib/steam-api", () => ({
  getSteamOwnedGames: jest.fn(),
}));

import { getSteamOwnedGames } from "@/lib/steam-api";

function makeRequest(query: string) {
  return new Request(
    `http://localhost:3000/api/profile/steam/games${query}`
  ) as NextRequest;
}

describe("GET /api/profile/steam/games", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns 400 when steamId is missing", async () => {
    const response = await GET(makeRequest(""));
    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.error).toContain("steamId required");
  });

  it("returns games list on success", async () => {
    const mockGames = [
      { appid: 730, name: "CS2", playtime_forever: 1200, img_icon_url: "abc" },
    ];
    (getSteamOwnedGames as jest.Mock).mockResolvedValue(mockGames);

    const response = await GET(makeRequest("?steamId=76561197960435530"));
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.games).toEqual(mockGames);
  });

  it("returns empty array when Steam API returns null", async () => {
    (getSteamOwnedGames as jest.Mock).mockResolvedValue(null);

    const response = await GET(makeRequest("?steamId=76561197960435530"));
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.games).toEqual([]);
  });
});
