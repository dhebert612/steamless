import type { NextRequest } from "next/server";
import { GET } from "./route";

jest.mock("@/lib/steam-api", () => ({
  getSteamPlayerAchievements: jest.fn(),
  getSteamGlobalAchievementPercentages: jest.fn(),
  getSteamFullSchemaForGame: jest.fn(),
  getSteamUserStatsForGame: jest.fn(),
  getSteamPlayerSummaries: jest.fn(),
}));

import {
  getSteamPlayerAchievements,
  getSteamGlobalAchievementPercentages,
  getSteamFullSchemaForGame,
  getSteamUserStatsForGame,
  getSteamPlayerSummaries,
} from "@/lib/steam-api";

function makeRequest(query: string) {
  return new Request(
    `http://localhost:3000/api/profile/steam/friend-game-stats${query}`
  ) as NextRequest;
}

describe("GET /api/profile/steam/friend-game-stats", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns 400 when friendSteamId is missing", async () => {
    const response = await GET(makeRequest("?appId=730"));
    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.error).toContain("friendSteamId and appId required");
  });

  it("returns 400 when appId is missing", async () => {
    const response = await GET(makeRequest("?friendSteamId=76561197960435530"));
    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.error).toContain("friendSteamId and appId required");
  });

  it("returns error message when friend's profile is private", async () => {
    (getSteamPlayerSummaries as jest.Mock).mockResolvedValue([
      { steamid: "76561197960435530", personaname: "PrivateFriend", avatar: "https://example.com/avatar.jpg" },
    ]);
    (getSteamPlayerAchievements as jest.Mock).mockResolvedValue(null);
    (getSteamGlobalAchievementPercentages as jest.Mock).mockResolvedValue([]);
    (getSteamFullSchemaForGame as jest.Mock).mockResolvedValue({
      gameName: "Test Game",
      achievements: [],
      stats: [],
    });

    const response = await GET(makeRequest("?friendSteamId=76561197960435530&appId=730"));
    expect(response.status).toBe(200);
    const json = await response.json();

    expect(json.friendName).toBe("PrivateFriend");
    expect(json.error).toContain("profile may be private");
    expect(json.achievements).toEqual([]);
  });

  it("returns friend achievements with global percentages", async () => {
    const mockSummaries = [
      { steamid: "76561197960435530", personaname: "TestFriend", avatar: "https://example.com/avatar.jpg" },
    ];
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
      stats: [],
    };

    (getSteamPlayerSummaries as jest.Mock).mockResolvedValue(mockSummaries);
    (getSteamPlayerAchievements as jest.Mock).mockResolvedValue(mockPlayerAchievements);
    (getSteamGlobalAchievementPercentages as jest.Mock).mockResolvedValue(mockGlobalPercentages);
    (getSteamFullSchemaForGame as jest.Mock).mockResolvedValue(mockSchema);

    const response = await GET(makeRequest("?friendSteamId=76561197960435530&appId=730"));
    expect(response.status).toBe(200);
    const json = await response.json();

    expect(json.friendSteamId).toBe("76561197960435530");
    expect(json.friendName).toBe("TestFriend");
    expect(json.friendAvatar).toBe("https://example.com/avatar.jpg");
    expect(json.gameName).toBe("Counter-Strike 2");
    expect(json.achievements).toHaveLength(2);
    expect(json.achievements[0].globalPercent).toBe(85.5);
    expect(json.achievements[1].globalPercent).toBe(72.3);
    expect(json.hasStats).toBe(false);
  });

  it("returns friend stats when game has stats", async () => {
    const mockSummaries = [
      { steamid: "76561197960435530", personaname: "TestFriend", avatar: "https://example.com/avatar.jpg" },
    ];
    const mockPlayerAchievements = {
      gameName: "Team Fortress 2",
      achievements: [],
    };
    const mockSchema = {
      gameName: "Team Fortress 2",
      achievements: [],
      stats: [
        { name: "total_kills", displayName: "Total Kills" },
        { name: "total_deaths", displayName: "Total Deaths" },
      ],
    };
    const mockUserStats = [
      { name: "total_kills", value: 2500 },
      { name: "total_deaths", value: 1200 },
    ];

    (getSteamPlayerSummaries as jest.Mock).mockResolvedValue(mockSummaries);
    (getSteamPlayerAchievements as jest.Mock).mockResolvedValue(mockPlayerAchievements);
    (getSteamGlobalAchievementPercentages as jest.Mock).mockResolvedValue([]);
    (getSteamFullSchemaForGame as jest.Mock).mockResolvedValue(mockSchema);
    (getSteamUserStatsForGame as jest.Mock).mockResolvedValue(mockUserStats);

    const response = await GET(makeRequest("?friendSteamId=76561197960435530&appId=440"));
    expect(response.status).toBe(200);
    const json = await response.json();

    expect(json.hasStats).toBe(true);
    expect(json.stats).toHaveLength(2);
    expect(json.stats[0].name).toBe("total_kills");
    expect(json.stats[0].value).toBe(2500);
    expect(json.stats[1].name).toBe("total_deaths");
    expect(json.stats[1].value).toBe(1200);
  });

  it("handles missing friend summary gracefully", async () => {
    (getSteamPlayerSummaries as jest.Mock).mockResolvedValue([]);
    (getSteamPlayerAchievements as jest.Mock).mockResolvedValue({
      gameName: "Test Game",
      achievements: [],
    });
    (getSteamGlobalAchievementPercentages as jest.Mock).mockResolvedValue([]);
    (getSteamFullSchemaForGame as jest.Mock).mockResolvedValue({
      gameName: "Test Game",
      achievements: [],
      stats: [],
    });

    const response = await GET(makeRequest("?friendSteamId=76561197960435530&appId=730"));
    expect(response.status).toBe(200);
    const json = await response.json();

    expect(json.friendSteamId).toBe("76561197960435530");
    expect(json.friendName).toBe("76561197960435530"); // Falls back to steamId
    expect(json.friendAvatar).toBeUndefined();
  });

  it("handles null global percentages gracefully", async () => {
    (getSteamPlayerSummaries as jest.Mock).mockResolvedValue([
      { steamid: "76561197960435530", personaname: "TestFriend" },
    ]);
    (getSteamPlayerAchievements as jest.Mock).mockResolvedValue({
      gameName: "Test Game",
      achievements: [
        { apiname: "test", name: "Test", description: "Test", achieved: true },
      ],
    });
    (getSteamGlobalAchievementPercentages as jest.Mock).mockResolvedValue(null);
    (getSteamFullSchemaForGame as jest.Mock).mockResolvedValue({
      gameName: "Test Game",
      achievements: [],
      stats: [],
    });

    const response = await GET(makeRequest("?friendSteamId=76561197960435530&appId=730"));
    expect(response.status).toBe(200);
    const json = await response.json();

    expect(json.achievements).toHaveLength(1);
    expect(json.achievements[0].globalPercent).toBeUndefined();
  });

  it("handles null user stats gracefully when game has stats", async () => {
    (getSteamPlayerSummaries as jest.Mock).mockResolvedValue([
      { steamid: "76561197960435530", personaname: "TestFriend" },
    ]);
    (getSteamPlayerAchievements as jest.Mock).mockResolvedValue({
      gameName: "Test Game",
      achievements: [],
    });
    (getSteamGlobalAchievementPercentages as jest.Mock).mockResolvedValue([]);
    (getSteamFullSchemaForGame as jest.Mock).mockResolvedValue({
      gameName: "Test Game",
      achievements: [],
      stats: [{ name: "test_stat", displayName: "Test Stat" }],
    });
    (getSteamUserStatsForGame as jest.Mock).mockResolvedValue(null);

    const response = await GET(makeRequest("?friendSteamId=76561197960435530&appId=730"));
    expect(response.status).toBe(200);
    const json = await response.json();

    expect(json.hasStats).toBe(true);
    expect(json.stats).toHaveLength(1);
    expect(json.stats[0].value).toBeUndefined();
  });
});
