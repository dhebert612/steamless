import type { NextRequest } from "next/server";
import { GET } from "./route";

jest.mock("@/lib/steam-api", () => ({
  getSteamPlayerAchievements: jest.fn(),
}));

import { getSteamPlayerAchievements } from "@/lib/steam-api";

function makeRequest(query: string) {
  return new Request(
    `http://localhost:3000/api/profile/steam/achievements${query}`
  ) as NextRequest;
}

describe("GET /api/profile/steam/achievements", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns 400 when steamId is missing", async () => {
    const response = await GET(makeRequest("?appId=730"));
    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.error).toContain("steamId and appId required");
  });

  it("returns 400 when appId is missing", async () => {
    const response = await GET(
      makeRequest("?steamId=76561197960435530")
    );
    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.error).toContain("steamId and appId required");
  });

  it("returns achievements on success", async () => {
    const mockResult = {
      gameName: "Counter-Strike 2",
      achievements: [
        {
          apiname: "ach1",
          name: "First Blood",
          description: "Get the first kill",
          achieved: true,
          unlocktime: 1609459200,
        },
      ],
    };
    (getSteamPlayerAchievements as jest.Mock).mockResolvedValue(mockResult);

    const response = await GET(
      makeRequest("?steamId=76561197960435530&appId=730")
    );
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.result).toEqual(mockResult);
    expect(getSteamPlayerAchievements).toHaveBeenCalledWith(
      "76561197960435530",
      730
    );
  });

  it("returns null result when Steam API returns null", async () => {
    (getSteamPlayerAchievements as jest.Mock).mockResolvedValue(null);

    const response = await GET(
      makeRequest("?steamId=76561197960435530&appId=730")
    );
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.result).toBeNull();
  });
});
