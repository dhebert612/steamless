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
});
