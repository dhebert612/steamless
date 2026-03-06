import type { NextRequest } from "next/server";
import { GET } from "./route";

jest.mock("@/lib/steam-api", () => ({
  getSteamFriendList: jest.fn(),
}));

import { getSteamFriendList } from "@/lib/steam-api";

function makeRequest(query: string) {
  return new Request(
    `http://localhost:3000/api/profile/steam/friends${query}`
  ) as NextRequest;
}

describe("GET /api/profile/steam/friends", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns 400 when steamId is missing", async () => {
    const response = await GET(makeRequest(""));
    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.error).toContain("steamId required");
  });

  it("returns friends list on success", async () => {
    const mockFriends = [
      {
        steamid: "76561197960435531",
        personaname: "Friend1",
        avatarfull: "https://example.com/avatar.jpg",
        friend_since: 1609459200,
        relationship: "friend",
      },
    ];
    (getSteamFriendList as jest.Mock).mockResolvedValue(mockFriends);

    const response = await GET(makeRequest("?steamId=76561197960435530"));
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.friends).toEqual(mockFriends);
  });

  it("returns empty array when Steam API returns null", async () => {
    (getSteamFriendList as jest.Mock).mockResolvedValue(null);

    const response = await GET(makeRequest("?steamId=76561197960435530"));
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.friends).toEqual([]);
  });

  it("returns friends with online status (personastate) when available", async () => {
    // personastate 1 = Online
    const mockOnlineFriend = {
      steamid: "76561197960435531",
      personaname: "OnlineFriend",
      avatarfull: "https://example.com/avatar.jpg",
      friend_since: 1609459200,
      relationship: "friend",
      personastate: 1,
      lastlogoff: 1704067200,
    };
    (getSteamFriendList as jest.Mock).mockResolvedValue([mockOnlineFriend]);

    const response = await GET(makeRequest("?steamId=76561197960435530"));
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.friends[0].personastate).toBe(1);
    expect(json.friends[0].lastlogoff).toBe(1704067200);
  });

  it("returns friends with offline status and lastlogoff timestamp", async () => {
    // personastate 0 = Offline, lastlogoff = when they went offline
    const mockOfflineFriend = {
      steamid: "76561197960435532",
      personaname: "OfflineFriend",
      avatarfull: "https://example.com/avatar2.jpg",
      friend_since: 1609459200,
      relationship: "friend",
      personastate: 0,
      lastlogoff: 1704067200,
    };
    (getSteamFriendList as jest.Mock).mockResolvedValue([mockOfflineFriend]);

    const response = await GET(makeRequest("?steamId=76561197960435530"));
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.friends[0].personastate).toBe(0);
    expect(json.friends[0].lastlogoff).toBe(1704067200);
  });

  it("returns friends with various online states (Busy, Away, etc.)", async () => {
    // Test all persona states: 0=Offline, 1=Online, 2=Busy, 3=Away, 4=Snooze, 5=Looking to trade, 6=Looking to play
    const mockFriendsWithStates = [
      { steamid: "1", personaname: "Offline", personastate: 0, friend_since: 1609459200, relationship: "friend" },
      { steamid: "2", personaname: "Online", personastate: 1, friend_since: 1609459200, relationship: "friend" },
      { steamid: "3", personaname: "Busy", personastate: 2, friend_since: 1609459200, relationship: "friend" },
      { steamid: "4", personaname: "Away", personastate: 3, friend_since: 1609459200, relationship: "friend" },
      { steamid: "5", personaname: "Snooze", personastate: 4, friend_since: 1609459200, relationship: "friend" },
      { steamid: "6", personaname: "LookingToTrade", personastate: 5, friend_since: 1609459200, relationship: "friend" },
      { steamid: "7", personaname: "LookingToPlay", personastate: 6, friend_since: 1609459200, relationship: "friend" },
    ];
    (getSteamFriendList as jest.Mock).mockResolvedValue(mockFriendsWithStates);

    const response = await GET(makeRequest("?steamId=76561197960435530"));
    expect(response.status).toBe(200);
    const json = await response.json();

    // Verify all states are passed through correctly
    expect(json.friends).toHaveLength(7);
    expect(json.friends[0].personastate).toBe(0);
    expect(json.friends[1].personastate).toBe(1);
    expect(json.friends[2].personastate).toBe(2);
    expect(json.friends[3].personastate).toBe(3);
    expect(json.friends[4].personastate).toBe(4);
    expect(json.friends[5].personastate).toBe(5);
    expect(json.friends[6].personastate).toBe(6);
  });

  it("handles friends without personastate or lastlogoff (private profiles)", async () => {
    // Some profiles may not expose online status due to privacy settings
    const mockPrivateFriend = {
      steamid: "76561197960435533",
      personaname: "PrivateFriend",
      avatarfull: "https://example.com/avatar3.jpg",
      friend_since: 1609459200,
      relationship: "friend",
      // personastate and lastlogoff intentionally omitted
    };
    (getSteamFriendList as jest.Mock).mockResolvedValue([mockPrivateFriend]);

    const response = await GET(makeRequest("?steamId=76561197960435530"));
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.friends[0].personastate).toBeUndefined();
    expect(json.friends[0].lastlogoff).toBeUndefined();
  });
});
