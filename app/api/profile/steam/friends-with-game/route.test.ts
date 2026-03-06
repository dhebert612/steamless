import type { NextRequest } from "next/server";
import { GET } from "./route";

jest.mock("@/lib/steam-api", () => ({
  getSteamFriendList: jest.fn(),
  getSteamOwnedGame: jest.fn(),
}));

import { getSteamFriendList, getSteamOwnedGame } from "@/lib/steam-api";

function makeRequest(query: string) {
  return new Request(
    `http://localhost:3000/api/profile/steam/friends-with-game${query}`
  ) as NextRequest;
}

describe("GET /api/profile/steam/friends-with-game", () => {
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

  it("returns empty array when user has no friends", async () => {
    (getSteamFriendList as jest.Mock).mockResolvedValue(null);

    const response = await GET(makeRequest("?steamId=76561197960435530&appId=730"));
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.friends).toEqual([]);
  });

  it("returns empty array when friends list is empty", async () => {
    (getSteamFriendList as jest.Mock).mockResolvedValue([]);

    const response = await GET(makeRequest("?steamId=76561197960435530&appId=730"));
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.friends).toEqual([]);
  });

  it("returns friends who own the game sorted by playtime", async () => {
    const mockFriends = [
      {
        steamid: "friend1",
        personaname: "Alice",
        avatarfull: "https://example.com/alice.jpg",
        relationship: "friend",
        friend_since: 1609459200,
      },
      {
        steamid: "friend2",
        personaname: "Bob",
        avatarfull: "https://example.com/bob.jpg",
        relationship: "friend",
        friend_since: 1609459200,
      },
      {
        steamid: "friend3",
        personaname: "Charlie",
        avatarfull: "https://example.com/charlie.jpg",
        relationship: "friend",
        friend_since: 1609459200,
      },
    ];

    (getSteamFriendList as jest.Mock).mockResolvedValue(mockFriends);
    (getSteamOwnedGame as jest.Mock)
      .mockResolvedValueOnce({ playtimeMinutes: 500 }) // Alice owns it
      .mockResolvedValueOnce(null) // Bob doesn't own it
      .mockResolvedValueOnce({ playtimeMinutes: 1000 }); // Charlie owns it with more playtime

    const response = await GET(makeRequest("?steamId=76561197960435530&appId=730"));
    expect(response.status).toBe(200);
    const json = await response.json();

    expect(json.friends).toHaveLength(2);
    // Should be sorted by playtime descending (Charlie first)
    expect(json.friends[0].steamid).toBe("friend3");
    expect(json.friends[0].personaname).toBe("Charlie");
    expect(json.friends[0].playtimeMinutes).toBe(1000);
    expect(json.friends[1].steamid).toBe("friend1");
    expect(json.friends[1].personaname).toBe("Alice");
    expect(json.friends[1].playtimeMinutes).toBe(500);
  });

  it("handles friends without personaname by using steamid", async () => {
    const mockFriends = [
      {
        steamid: "friend1",
        personaname: undefined,
        avatarfull: undefined,
        relationship: "friend",
        friend_since: 1609459200,
      },
    ];

    (getSteamFriendList as jest.Mock).mockResolvedValue(mockFriends);
    (getSteamOwnedGame as jest.Mock).mockResolvedValue({ playtimeMinutes: 100 });

    const response = await GET(makeRequest("?steamId=76561197960435530&appId=730"));
    expect(response.status).toBe(200);
    const json = await response.json();

    expect(json.friends).toHaveLength(1);
    expect(json.friends[0].personaname).toBe("friend1"); // Falls back to steamid
  });

  it("handles ownership check errors gracefully", async () => {
    const mockFriends = [
      {
        steamid: "friend1",
        personaname: "Alice",
        avatarfull: "https://example.com/alice.jpg",
        relationship: "friend",
        friend_since: 1609459200,
      },
    ];

    (getSteamFriendList as jest.Mock).mockResolvedValue(mockFriends);
    (getSteamOwnedGame as jest.Mock).mockRejectedValue(new Error("API Error"));

    const response = await GET(makeRequest("?steamId=76561197960435530&appId=730"));
    expect(response.status).toBe(200);
    const json = await response.json();

    expect(json.friends).toEqual([]); // Error treated as not owning
  });

  it("limits friend checks to first 50 friends", async () => {
    // Create 60 mock friends
    const mockFriends = Array.from({ length: 60 }, (_, i) => ({
      steamid: `friend${i}`,
      personaname: `User${i}`,
      avatarfull: `https://example.com/user${i}.jpg`,
      relationship: "friend",
      friend_since: 1609459200,
    }));

    (getSteamFriendList as jest.Mock).mockResolvedValue(mockFriends);
    (getSteamOwnedGame as jest.Mock).mockResolvedValue({ playtimeMinutes: 100 });

    await GET(makeRequest("?steamId=76561197960435530&appId=730"));

    // Should only check first 50 friends
    expect(getSteamOwnedGame).toHaveBeenCalledTimes(50);
  });
});
