import type { NextRequest } from "next/server";
import { GET } from "./route";

jest.mock("@/lib/steam-api", () => ({
  getSteamPlayerAchievements: jest.fn(),
  getSteamGlobalAchievementPercentages: jest.fn(),
  getSteamFullSchemaForGame: jest.fn(),
  getSteamUserStatsForGame: jest.fn(),
  getSteamGlobalStatsForGame: jest.fn(),
}));

import {
  getSteamPlayerAchievements,
  getSteamGlobalAchievementPercentages,
  getSteamFullSchemaForGame,
  getSteamUserStatsForGame,
  getSteamGlobalStatsForGame,
} from "@/lib/steam-api";

function makeRequest(query: string) {
  return new Request(
    `http://localhost:3000/api/profile/steam/game-stats${query}`
  ) as NextRequest;
}

describe("GET /api/profile/steam/game-stats", () => {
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
    const response = await GET(makeRequest("?steamId=76561197960435530"));
    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.error).toContain("steamId and appId required");
  });

  it("returns combined achievements with global percentages on success", async () => {
    const mockPlayerAchievements = {
      gameName: "Counter-Strike 2",
      achievements: [
        {
          apiname: "ach_win_round",
          name: "Win a Round",
          description: "Win your first round",
          achieved: true,
          unlocktime: 1609459200,
          icon: "https://example.com/icon.jpg",
          icongray: "https://example.com/icon_gray.jpg",
        },
        {
          apiname: "ach_get_kill",
          name: "First Blood",
          description: "Get your first kill",
          achieved: false,
          icon: "https://example.com/icon2.jpg",
          icongray: "https://example.com/icon2_gray.jpg",
        },
      ],
    };
    const mockGlobalPercentages = [
      { name: "ach_win_round", percent: 85.5 },
      { name: "ach_get_kill", percent: 72.3 },
    ];
    const mockSchema = {
      gameName: "Counter-Strike 2",
      achievements: [],
      stats: [], // No stats for this test
    };

    (getSteamPlayerAchievements as jest.Mock).mockResolvedValue(mockPlayerAchievements);
    (getSteamGlobalAchievementPercentages as jest.Mock).mockResolvedValue(mockGlobalPercentages);
    (getSteamFullSchemaForGame as jest.Mock).mockResolvedValue(mockSchema);

    const response = await GET(makeRequest("?steamId=76561197960435530&appId=730"));
    expect(response.status).toBe(200);
    const json = await response.json();

    expect(json.gameName).toBe("Counter-Strike 2");
    expect(json.achievements).toHaveLength(2);
    expect(json.achievements[0].globalPercent).toBe(85.5);
    expect(json.achievements[1].globalPercent).toBe(72.3);
    expect(json.hasStats).toBe(false);
    expect(json.stats).toBeNull();
  });

  it("returns game stats when game has stats", async () => {
    const mockPlayerAchievements = {
      gameName: "Team Fortress 2",
      achievements: [],
    };
    const mockGlobalPercentages: never[] = [];
    const mockSchema = {
      gameName: "Team Fortress 2",
      achievements: [],
      stats: [
        { name: "total_kills", displayName: "Total Kills" },
        { name: "total_deaths", displayName: "Total Deaths" },
      ],
    };
    const mockUserStats = [
      { name: "total_kills", value: 1500 },
      { name: "total_deaths", value: 800 },
    ];
    const mockGlobalStats = [
      { name: "total_kills", total: 9999999999 },
      { name: "total_deaths", total: 5555555555 },
    ];

    (getSteamPlayerAchievements as jest.Mock).mockResolvedValue(mockPlayerAchievements);
    (getSteamGlobalAchievementPercentages as jest.Mock).mockResolvedValue(mockGlobalPercentages);
    (getSteamFullSchemaForGame as jest.Mock).mockResolvedValue(mockSchema);
    (getSteamUserStatsForGame as jest.Mock).mockResolvedValue(mockUserStats);
    (getSteamGlobalStatsForGame as jest.Mock).mockResolvedValue(mockGlobalStats);

    const response = await GET(makeRequest("?steamId=76561197960435530&appId=440"));
    expect(response.status).toBe(200);
    const json = await response.json();

    expect(json.hasStats).toBe(true);
    expect(json.stats).toHaveLength(2);
    expect(json.stats[0].name).toBe("total_kills");
    expect(json.stats[0].userValue).toBe(1500);
    expect(json.stats[0].globalTotal).toBe(9999999999);
    expect(json.stats[1].name).toBe("total_deaths");
    expect(json.stats[1].userValue).toBe(800);
    expect(json.stats[1].globalTotal).toBe(5555555555);

    // Verify stats fetch was called with correct stat names
    expect(getSteamUserStatsForGame).toHaveBeenCalledWith("76561197960435530", 440);
    expect(getSteamGlobalStatsForGame).toHaveBeenCalledWith(440, ["total_kills", "total_deaths"]);
  });

  it("handles null player achievements gracefully", async () => {
    (getSteamPlayerAchievements as jest.Mock).mockResolvedValue(null);
    (getSteamGlobalAchievementPercentages as jest.Mock).mockResolvedValue([]);
    (getSteamFullSchemaForGame as jest.Mock).mockResolvedValue({
      gameName: "Test Game",
      achievements: [],
      stats: [],
    });

    const response = await GET(makeRequest("?steamId=76561197960435530&appId=730"));
    expect(response.status).toBe(200);
    const json = await response.json();

    expect(json.achievements).toEqual([]);
    expect(json.gameName).toBe("Test Game");
  });

  it("handles null global percentages gracefully", async () => {
    const mockPlayerAchievements = {
      gameName: "Test Game",
      achievements: [
        { apiname: "test", name: "Test", description: "Test", achieved: true },
      ],
    };

    (getSteamPlayerAchievements as jest.Mock).mockResolvedValue(mockPlayerAchievements);
    (getSteamGlobalAchievementPercentages as jest.Mock).mockResolvedValue(null);
    (getSteamFullSchemaForGame as jest.Mock).mockResolvedValue({
      gameName: "Test Game",
      achievements: [],
      stats: [],
    });

    const response = await GET(makeRequest("?steamId=76561197960435530&appId=730"));
    expect(response.status).toBe(200);
    const json = await response.json();

    expect(json.achievements).toHaveLength(1);
    expect(json.achievements[0].globalPercent).toBeUndefined();
  });

  it("handles null user stats gracefully when game has stats", async () => {
    const mockSchema = {
      gameName: "Test Game",
      achievements: [],
      stats: [{ name: "test_stat", displayName: "Test Stat" }],
    };

    (getSteamPlayerAchievements as jest.Mock).mockResolvedValue({ gameName: "Test Game", achievements: [] });
    (getSteamGlobalAchievementPercentages as jest.Mock).mockResolvedValue([]);
    (getSteamFullSchemaForGame as jest.Mock).mockResolvedValue(mockSchema);
    (getSteamUserStatsForGame as jest.Mock).mockResolvedValue(null);
    (getSteamGlobalStatsForGame as jest.Mock).mockResolvedValue([{ name: "test_stat", total: 1000 }]);

    const response = await GET(makeRequest("?steamId=76561197960435530&appId=730"));
    expect(response.status).toBe(200);
    const json = await response.json();

    expect(json.hasStats).toBe(true);
    expect(json.stats).toHaveLength(1);
    expect(json.stats[0].userValue).toBeUndefined();
    expect(json.stats[0].globalTotal).toBe(1000);
  });

  it("does not fetch stats when schema has no stats", async () => {
    const mockSchema = {
      gameName: "Achievement Only Game",
      achievements: [],
      stats: [], // Empty stats array
    };

    (getSteamPlayerAchievements as jest.Mock).mockResolvedValue({ gameName: "Achievement Only Game", achievements: [] });
    (getSteamGlobalAchievementPercentages as jest.Mock).mockResolvedValue([]);
    (getSteamFullSchemaForGame as jest.Mock).mockResolvedValue(mockSchema);

    const response = await GET(makeRequest("?steamId=76561197960435530&appId=730"));
    expect(response.status).toBe(200);
    const json = await response.json();

    expect(json.hasStats).toBe(false);
    expect(json.stats).toBeNull();

    // Verify stats fetch functions were NOT called
    expect(getSteamUserStatsForGame).not.toHaveBeenCalled();
    expect(getSteamGlobalStatsForGame).not.toHaveBeenCalled();
  });
});
