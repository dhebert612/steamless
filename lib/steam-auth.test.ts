import {
  getSteamLoginUrl,
  extractSteamId,
  verifySteamCallback,
} from "./steam-auth";

describe("getSteamLoginUrl", () => {
  it("returns a URL with correct OpenID params", () => {
    const url = getSteamLoginUrl(
      "https://example.com/callback",
      "https://example.com"
    );
    expect(url).toContain("https://steamcommunity.com/openid/login");
    expect(url).toContain("openid.mode=checkid_setup");
    expect(url).toContain("example.com");
  });
});

describe("extractSteamId", () => {
  it("extracts steam ID from valid claimed_id URL", () => {
    expect(
      extractSteamId("https://steamcommunity.com/openid/id/76561197960435530")
    ).toBe("76561197960435530");
  });

  it("returns null for invalid prefix", () => {
    expect(extractSteamId("https://example.com/id/123")).toBeNull();
  });

  it("returns null for non-numeric ID", () => {
    expect(
      extractSteamId("https://steamcommunity.com/openid/id/abc123")
    ).toBeNull();
  });

  it("returns null for empty string", () => {
    expect(extractSteamId("")).toBeNull();
  });
});

describe("verifySteamCallback", () => {
  const validCallbackUrl =
    "https://example.com/callback?openid.ns=http%3A%2F%2Fspecs.openid.net%2Fauth%2F2.0&openid.mode=id_res&openid.op_endpoint=https%3A%2F%2Fsteamcommunity.com%2Fopenid%2Flogin&openid.claimed_id=https%3A%2F%2Fsteamcommunity.com%2Fopenid%2Fid%2F76561197960435530&openid.identity=https%3A%2F%2Fsteamcommunity.com%2Fopenid%2Fid%2F76561197960435530";

  beforeEach(() => {
    global.fetch = jest.fn();
  });

  it("returns invalid_openid when openid.mode is not id_res", async () => {
    const url = "https://example.com/callback?openid.mode=checkid_setup";
    expect(await verifySteamCallback(url, "api-key")).toEqual({
      ok: false,
      reason: "invalid_openid",
    });
  });

  it("returns invalid_openid when openid.op_endpoint is wrong", async () => {
    const url =
      "https://example.com/callback?openid.mode=id_res&openid.op_endpoint=https%3A%2F%2Fwrong.com";
    expect(await verifySteamCallback(url, "api-key")).toEqual({
      ok: false,
      reason: "invalid_openid",
    });
  });

  it("returns invalid_openid when claimed_id is invalid", async () => {
    const url =
      "https://example.com/callback?openid.mode=id_res&openid.op_endpoint=https%3A%2F%2Fsteamcommunity.com%2Fopenid%2Flogin&openid.claimed_id=https%3A%2F%2Fwrong.com%2Fid%2F123";
    expect(await verifySteamCallback(url, "api-key")).toEqual({
      ok: false,
      reason: "invalid_openid",
    });
  });

  it("returns invalid_openid when Steam verification fails", async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      text: () => Promise.resolve("is_valid:false"),
    });
    expect(await verifySteamCallback(validCallbackUrl, "api-key")).toEqual({
      ok: false,
      reason: "invalid_openid",
    });
  });

  it("returns no_player_summary when Steam API returns no players", async () => {
    (global.fetch as jest.Mock)
      .mockResolvedValueOnce({
        text: () => Promise.resolve("is_valid:true"),
      })
      .mockResolvedValueOnce({
        json: () =>
          Promise.resolve({ response: { players: [] } }),
      });
    expect(await verifySteamCallback(validCallbackUrl, "api-key")).toEqual({
      ok: false,
      reason: "no_player_summary",
    });
  });

  it("returns profile_not_public when communityvisibilitystate is not Public (3)", async () => {
    (global.fetch as jest.Mock)
      .mockResolvedValueOnce({
        text: () => Promise.resolve("is_valid:true"),
      })
      .mockResolvedValueOnce({
        json: () =>
          Promise.resolve({
            response: {
              players: [
                {
                  personaname: "TestUser",
                  avatarfull: "https://example.com/avatar.jpg",
                  profileurl: "https://steamcommunity.com/id/test",
                  communityvisibilitystate: 2,
                },
              ],
            },
          }),
      });
    expect(await verifySteamCallback(validCallbackUrl, "api-key")).toEqual({
      ok: false,
      reason: "profile_not_public",
    });
  });

  it("returns game_details_not_public when GetOwnedGames has no visible library", async () => {
    (global.fetch as jest.Mock)
      .mockResolvedValueOnce({
        text: () => Promise.resolve("is_valid:true"),
      })
      .mockResolvedValueOnce({
        json: () =>
          Promise.resolve({
            response: {
              players: [
                {
                  personaname: "TestUser",
                  avatarfull: "https://example.com/avatar.jpg",
                  profileurl: "https://steamcommunity.com/id/test",
                  communityvisibilitystate: 3,
                },
              ],
            },
          }),
      })
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ response: {} }),
      });
    expect(await verifySteamCallback(validCallbackUrl, "api-key")).toEqual({
      ok: false,
      reason: "game_details_not_public",
    });
  });

  it("returns user when verification succeeds with public profile and visible games", async () => {
    (global.fetch as jest.Mock)
      .mockResolvedValueOnce({
        text: () => Promise.resolve("is_valid:true"),
      })
      .mockResolvedValueOnce({
        json: () =>
          Promise.resolve({
            response: {
              players: [
                {
                  personaname: "TestUser",
                  avatarfull: "https://example.com/avatar.jpg",
                  profileurl: "https://steamcommunity.com/id/test",
                  communityvisibilitystate: 3,
                },
              ],
            },
          }),
      })
      .mockResolvedValueOnce({
        json: () =>
          Promise.resolve({
            response: { game_count: 0, games: [] },
          }),
      });
    const result = await verifySteamCallback(validCallbackUrl, "api-key");
    expect(result).toEqual({
      ok: true,
      user: {
        steamid: "76561197960435530",
        username: "TestUser",
        avatar: "https://example.com/avatar.jpg",
        profileUrl: "https://steamcommunity.com/id/test",
      },
    });
  });
});
