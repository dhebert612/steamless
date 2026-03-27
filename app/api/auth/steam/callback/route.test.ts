import type { NextRequest } from "next/server";
import { GET } from "./route";

jest.mock("@/lib/steam-auth", () => ({
  verifySteamCallback: jest.fn(),
}));

jest.mock("@/lib/session", () => ({
  getSession: jest.fn(),
}));

jest.mock("@/lib/url-utils", () => ({
  getBaseUrl: jest.fn(),
}));

jest.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  },
}));

import { verifySteamCallback } from "@/lib/steam-auth";
import { getSession } from "@/lib/session";
import { getBaseUrl } from "@/lib/url-utils";
import { prisma } from "@/lib/prisma";

const mockVerifySteamCallback = verifySteamCallback as jest.Mock;
const mockGetSession = getSession as jest.Mock;
const mockGetBaseUrl = getBaseUrl as jest.Mock;
const mockFindFirst = prisma.user.findFirst as jest.Mock;
const mockFindUnique = prisma.user.findUnique as jest.Mock;
const mockCreate = prisma.user.create as jest.Mock;
const mockUpdate = prisma.user.update as jest.Mock;

function createRequest(url: string): NextRequest {
  return new Request(url) as NextRequest;
}

describe("GET /api/auth/steam/callback", () => {
  const originalEnv = process.env;
  const baseUrl = "https://example.com";

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = { ...originalEnv, STEAM_API_KEY: "test-key" };
    mockGetBaseUrl.mockReturnValue(baseUrl);
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  describe("STEAM_API_KEY validation", () => {
    it("redirects to /?error=config when STEAM_API_KEY is missing", async () => {
      delete process.env.STEAM_API_KEY;
      const request = createRequest(
        "https://example.com/api/auth/steam/callback?openid.mode=id_res"
      );
      const response = await GET(request);

      expect(response.status).toBe(307);
      const location = response.headers.get("location");
      expect(location).toBe(`${baseUrl}/?error=config`);
      expect(mockVerifySteamCallback).not.toHaveBeenCalled();
    });

    it("redirects to /?error=config when STEAM_API_KEY is empty string", async () => {
      process.env.STEAM_API_KEY = "";
      const request = createRequest(
        "https://example.com/api/auth/steam/callback?openid.mode=id_res"
      );
      const response = await GET(request);

      expect(response.status).toBe(307);
      const location = response.headers.get("location");
      expect(location).toBe(`${baseUrl}/?error=config`);
    });
  });

  describe("verifySteamCallback", () => {
    it("uses getBaseUrl with the request to build redirect URLs", async () => {
      mockVerifySteamCallback.mockResolvedValue({ ok: false, reason: "invalid_openid" });
      const request = createRequest(
        "https://example.com/api/auth/steam/callback?openid.mode=id_res"
      );

      await GET(request);

      expect(mockGetBaseUrl).toHaveBeenCalledWith(request);
    });

    it("passes correct callbackUrl and steamApiKey to verifySteamCallback", async () => {
      mockVerifySteamCallback.mockResolvedValue({ ok: false, reason: "invalid_openid" });
      const request = createRequest(
        "https://example.com/api/auth/steam/callback?openid.mode=id_res&openid.claimed_id=foo"
      );

      await GET(request);

      expect(mockVerifySteamCallback).toHaveBeenCalledWith(
        `${baseUrl}/api/auth/steam/callback?openid.mode=id_res&openid.claimed_id=foo`,
        "test-key"
      );
    });

    it("builds callbackUrl from baseUrl + request pathname + request search", async () => {
      mockVerifySteamCallback.mockResolvedValue({ ok: false, reason: "invalid_openid" });
      mockGetBaseUrl.mockReturnValue("https://app.example.com");
      const request = createRequest(
        "https://other.com/api/auth/steam/callback?openid.mode=id_res"
      );

      await GET(request);

      expect(mockVerifySteamCallback).toHaveBeenCalledWith(
        "https://app.example.com/api/auth/steam/callback?openid.mode=id_res",
        expect.any(String)
      );
    });

    it("redirects to /?error=auth_failed when verifySteamCallback fails (invalid_openid)", async () => {
      mockVerifySteamCallback.mockResolvedValue({ ok: false, reason: "invalid_openid" });
      const request = createRequest(
        "https://example.com/api/auth/steam/callback?openid.mode=id_res"
      );

      const response = await GET(request);

      expect(response.status).toBe(307);
      const location = response.headers.get("location");
      expect(location).toBe(`${baseUrl}/?error=auth_failed`);
      expect(mockFindFirst).not.toHaveBeenCalled();
    });

    it("redirects to /?error=auth_failed when verifySteamCallback fails (no_player_summary)", async () => {
      mockVerifySteamCallback.mockResolvedValue({ ok: false, reason: "no_player_summary" });
      const response = await GET(
        createRequest("https://example.com/api/auth/steam/callback?openid.mode=id_res")
      );
      expect(response.headers.get("location")).toBe(`${baseUrl}/?error=auth_failed`);
    });

    it("redirects to /?error=steam_profile_private when profile is not public", async () => {
      mockVerifySteamCallback.mockResolvedValue({ ok: false, reason: "profile_not_public" });
      const response = await GET(
        createRequest("https://example.com/api/auth/steam/callback?openid.mode=id_res")
      );
      expect(response.headers.get("location")).toBe(`${baseUrl}/?error=steam_profile_private`);
    });

    it("redirects to /?error=steam_library_private when game details are not public", async () => {
      mockVerifySteamCallback.mockResolvedValue({
        ok: false,
        reason: "game_details_not_public",
      });
      const response = await GET(
        createRequest("https://example.com/api/auth/steam/callback?openid.mode=id_res")
      );
      expect(response.headers.get("location")).toBe(`${baseUrl}/?error=steam_library_private`);
    });
  });

  describe("new user creation", () => {
    const steamUser = {
      steamid: "76561197960435530",
      username: "NewUser",
      avatar: "https://steam.example.com/avatar.jpg",
      profileUrl: "https://steamcommunity.com/id/newuser",
    };

    it("creates user when none exists and redirects to /", async () => {
      mockVerifySteamCallback.mockResolvedValue({ ok: true, user: steamUser });
      mockFindFirst.mockResolvedValue(null);
      mockFindUnique.mockResolvedValue(null);
      mockCreate.mockResolvedValue({
        id: 1,
        username: "NewUser",
        steamId: steamUser.steamid,
        profilePicture: steamUser.avatar,
      });

      const session = { save: jest.fn().mockResolvedValue(undefined) };
      mockGetSession.mockResolvedValue(session);

      const request = createRequest(
        "https://example.com/api/auth/steam/callback?openid.mode=id_res"
      );
      const response = await GET(request);

      expect(mockFindFirst).toHaveBeenCalledWith({
        where: { steamId: steamUser.steamid },
      });
      expect(mockCreate).toHaveBeenCalledWith({
        data: {
          username: "NewUser",
          steamId: steamUser.steamid,
          profilePicture: steamUser.avatar,
        },
      });
      expect(session.save).toHaveBeenCalled();
      expect(session.userId).toBe(1);
      expect(session.steamId).toBe(steamUser.steamid);
      expect(session.username).toBe(steamUser.username);
      expect(session.avatar).toBe(steamUser.avatar);

      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe(`${baseUrl}/`);
    });

    it("sanitizes username for new user (replaces invalid chars with underscore)", async () => {
      mockVerifySteamCallback.mockResolvedValue({
        ok: true,
        user: {
          ...steamUser,
          username: "User@Name!123",
        },
      });
      mockFindFirst.mockResolvedValue(null);
      mockFindUnique.mockResolvedValue(null);
      mockCreate.mockResolvedValue({
        id: 1,
        username: "User_Name_123",
        steamId: steamUser.steamid,
        profilePicture: steamUser.avatar,
      });
      mockGetSession.mockResolvedValue({
        save: jest.fn().mockResolvedValue(undefined),
      });

      await GET(
        createRequest("https://example.com/api/auth/steam/callback?openid.mode=id_res")
      );

      expect(mockCreate).toHaveBeenCalledWith({
        data: expect.objectContaining({
          username: "User_Name_123",
        }),
      });
    });

    it("generates unique username when baseUsername exists", async () => {
      mockVerifySteamCallback.mockResolvedValue({ ok: true, user: steamUser });
      mockFindFirst.mockResolvedValue(null);
      mockFindUnique
        .mockResolvedValueOnce({ id: 1 })
        .mockResolvedValueOnce({ id: 2 })
        .mockResolvedValueOnce(null);
      mockCreate.mockResolvedValue({
        id: 1,
        username: "NewUser_2",
        steamId: steamUser.steamid,
        profilePicture: steamUser.avatar,
      });
      mockGetSession.mockResolvedValue({
        save: jest.fn().mockResolvedValue(undefined),
      });

      await GET(
        createRequest("https://example.com/api/auth/steam/callback?openid.mode=id_res")
      );

      expect(mockFindUnique).toHaveBeenNthCalledWith(1, { where: { username: "NewUser" } });
      expect(mockFindUnique).toHaveBeenNthCalledWith(2, { where: { username: "NewUser_1" } });
      expect(mockFindUnique).toHaveBeenNthCalledWith(3, { where: { username: "NewUser_2" } });
      expect(mockCreate).toHaveBeenCalledWith({
        data: expect.objectContaining({
          username: "NewUser_2",
        }),
      });
    });

    it("truncates username to 50 chars for new user", async () => {
      const longName = "A".repeat(60);
      mockVerifySteamCallback.mockResolvedValue({
        ok: true,
        user: {
          ...steamUser,
          username: longName,
        },
      });
      mockFindFirst.mockResolvedValue(null);
      mockFindUnique.mockResolvedValue(null);
      mockCreate.mockResolvedValue({
        id: 1,
        username: "A".repeat(50),
        steamId: steamUser.steamid,
        profilePicture: steamUser.avatar,
      });
      mockGetSession.mockResolvedValue({
        save: jest.fn().mockResolvedValue(undefined),
      });

      await GET(
        createRequest("https://example.com/api/auth/steam/callback?openid.mode=id_res")
      );

      expect(mockCreate).toHaveBeenCalledWith({
        data: expect.objectContaining({
          username: "A".repeat(50),
        }),
      });
    });
  });

  describe("existing user", () => {
    const steamUser = {
      steamid: "76561197960435530",
      username: "ExistingUser",
      avatar: "https://steam.example.com/new-avatar.jpg",
      profileUrl: "https://steamcommunity.com/id/existing",
    };

    it("sets session with user data and redirects to / when user exists", async () => {
      const existingUser = {
        id: 1,
        username: "ExistingUser",
        steamId: steamUser.steamid,
        profilePicture: "https://blob.example.com/avatars/1-abc.png",
      };
      mockVerifySteamCallback.mockResolvedValue({ ok: true, user: steamUser });
      mockFindFirst.mockResolvedValue(existingUser);

      const session = { save: jest.fn().mockResolvedValue(undefined) };
      mockGetSession.mockResolvedValue(session);

      const request = createRequest(
        "https://example.com/api/auth/steam/callback?openid.mode=id_res"
      );
      const response = await GET(request);

      expect(mockFindFirst).toHaveBeenCalledWith({
        where: { steamId: steamUser.steamid },
      });
      expect(mockCreate).not.toHaveBeenCalled();
      expect(mockUpdate).not.toHaveBeenCalled();

      expect(session.userId).toBe(1);
      expect(session.steamId).toBe(steamUser.steamid);
      expect(session.username).toBe(steamUser.username);
      expect(session.avatar).toBe(existingUser.profilePicture);

      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe(`${baseUrl}/`);
    });

    it("preserves custom avatar (does not overwrite when profilePicture contains /avatars/)", async () => {
      const existingUser = {
        id: 1,
        username: "ExistingUser",
        steamId: steamUser.steamid,
        profilePicture: "https://blob.example.com/avatars/1-custom.png",
      };
      mockVerifySteamCallback.mockResolvedValue({ ok: true, user: steamUser });
      mockFindFirst.mockResolvedValue(existingUser);
      const session = { save: jest.fn().mockResolvedValue(undefined) };
      mockGetSession.mockResolvedValue(session);

      await GET(
        createRequest("https://example.com/api/auth/steam/callback?openid.mode=id_res")
      );

      expect(mockUpdate).not.toHaveBeenCalled();
      expect(session.avatar).toBe("https://blob.example.com/avatars/1-custom.png");
    });

    it("updates profilePicture from Steam when user has no custom avatar and Steam avatar differs", async () => {
      const existingUser = {
        id: 1,
        username: "ExistingUser",
        steamId: steamUser.steamid,
        profilePicture: "https://steam.example.com/old-avatar.jpg",
      };
      mockVerifySteamCallback.mockResolvedValue({ ok: true, user: steamUser });
      mockFindFirst.mockResolvedValue(existingUser);
      mockUpdate.mockResolvedValue({
        ...existingUser,
        profilePicture: steamUser.avatar,
      });
      mockGetSession.mockResolvedValue({
        save: jest.fn().mockResolvedValue(undefined),
      });

      await GET(
        createRequest("https://example.com/api/auth/steam/callback?openid.mode=id_res")
      );

      expect(mockUpdate).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { profilePicture: steamUser.avatar },
      });
    });

    it("does not update when Steam avatar is same as current profilePicture", async () => {
      const existingUser = {
        id: 1,
        username: "ExistingUser",
        steamId: steamUser.steamid,
        profilePicture: steamUser.avatar,
      };
      mockVerifySteamCallback.mockResolvedValue({ ok: true, user: steamUser });
      mockFindFirst.mockResolvedValue(existingUser);
      mockGetSession.mockResolvedValue({
        save: jest.fn().mockResolvedValue(undefined),
      });

      await GET(
        createRequest("https://example.com/api/auth/steam/callback?openid.mode=id_res")
      );

      expect(mockUpdate).not.toHaveBeenCalled();
    });

    it("uses Steam avatar when user has no profilePicture", async () => {
      const existingUser = {
        id: 1,
        username: "ExistingUser",
        steamId: steamUser.steamid,
        profilePicture: null,
      };
      mockVerifySteamCallback.mockResolvedValue({ ok: true, user: steamUser });
      mockFindFirst.mockResolvedValue(existingUser);
      const session = { save: jest.fn().mockResolvedValue(undefined) };
      mockGetSession.mockResolvedValue(session);

      await GET(
        createRequest("https://example.com/api/auth/steam/callback?openid.mode=id_res")
      );

      expect(session.avatar).toBe(steamUser.avatar);
    });
  });
});
