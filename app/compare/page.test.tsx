/**
 * @jest-environment jsdom
 *
 * Tests for app/compare/page.tsx  (Server Component)
 *
 * ComparePage is now an async Server Component that:
 *   1. Reads the session via getSession()
 *   2. If no steamId → renders ComparePageClient with isLoggedIn=false
 *   3. If steamId present → fetches yourLibraryGenreDist + friendsGenre
 *      in parallel and passes them as initial props
 *
 * Mutation-resistant coverage:
 *   - "no steamId → isLoggedIn=false" fails if `!steamId` is inverted
 *   - "steamId present → isLoggedIn=true" fails if the boolean is hardcoded wrong
 *   - "data passed correctly" fails if the Promise.all destructuring order swaps
 *   - "error → empty arrays" fails if errors propagate instead of being caught
 *   - "both fetches run in parallel" detects if one is dropped entirely
 */

jest.mock("@/lib/session", () => ({ getSession: jest.fn() }));
jest.mock("@/lib/steam-api", () => ({
  getSteamOwnedGames: jest.fn(),
  getSteamFriendList: jest.fn(),
}));
jest.mock("@/lib/crud", () => ({ getGenresForGames: jest.fn() }));
jest.mock("./ComparePageClient", () => ({
  __esModule: true,
  default: jest.fn(() => null),
}));

import { render } from "@testing-library/react";
import ComparePage from "./page";
import ComparePageClient from "./ComparePageClient";
import { getSession } from "@/lib/session";
import { getSteamOwnedGames, getSteamFriendList } from "@/lib/steam-api";
import { getGenresForGames } from "@/lib/crud";

const mockGetSession = getSession as jest.Mock;
const mockGetOwnedGames = getSteamOwnedGames as jest.Mock;
const mockGetFriendList = getSteamFriendList as jest.Mock;
const mockGetGenres = getGenresForGames as jest.Mock;
const MockClient = ComparePageClient as jest.Mock;

const STEAM_ID = "76561198012345678";

// Helpers ----------------------------------------------------------------

function makeOwnedGames(n: number) {
  return Array.from({ length: n }, (_, i) => ({
    appid: 500 + i,
    name: `Game ${i}`,
    playtime_forever: 60,
  }));
}

function makeGenreMap(appIds: number[], genres: string[]) {
  return new Map(appIds.map((id) => [id, genres]));
}

beforeEach(() => {
  jest.clearAllMocks();
  MockClient.mockReturnValue(null);
  // Default: no friends
  mockGetFriendList.mockResolvedValue([]);
  mockGetGenres.mockResolvedValue(new Map());
});

// -----------------------------------------------------------------------

describe("ComparePage (Server Component)", () => {
  describe("unauthenticated — no steamId in session", () => {
    it("renders ComparePageClient with isLoggedIn=false when session is null", async () => {
      mockGetSession.mockResolvedValue(null);
      render(await ComparePage());

      const [[props]] = MockClient.mock.calls;
      expect(props.isLoggedIn).toBe(false);
    });

    it("renders ComparePageClient with isLoggedIn=false when session has no steamId", async () => {
      mockGetSession.mockResolvedValue({});
      render(await ComparePage());

      const [[props]] = MockClient.mock.calls;
      expect(props.isLoggedIn).toBe(false);
    });

    it("passes empty arrays for both genre lists when not authenticated", async () => {
      mockGetSession.mockResolvedValue(null);
      render(await ComparePage());

      const [[props]] = MockClient.mock.calls;
      expect(props.initialYourLibGenre).toEqual([]);
      expect(props.initialFriendsGenre).toEqual([]);
    });

    it("does not call getSteamOwnedGames when not authenticated", async () => {
      mockGetSession.mockResolvedValue(null);
      render(await ComparePage());
      expect(mockGetOwnedGames).not.toHaveBeenCalled();
    });
  });

  describe("authenticated — steamId present", () => {
    beforeEach(() => {
      mockGetSession.mockResolvedValue({ steamId: STEAM_ID });
    });

    it("renders ComparePageClient with isLoggedIn=true", async () => {
      mockGetOwnedGames.mockResolvedValue([]);
      render(await ComparePage());

      const [[props]] = MockClient.mock.calls;
      expect(props.isLoggedIn).toBe(true);
    });

    it("fetches and passes your library genre distribution", async () => {
      const games = makeOwnedGames(2);
      mockGetOwnedGames.mockResolvedValue(games);
      mockGetGenres.mockResolvedValue(makeGenreMap([500, 501], ["Action", "RPG"]));

      render(await ComparePage());

      const [[props]] = MockClient.mock.calls;
      expect(props.initialYourLibGenre.length).toBeGreaterThan(0);
      // Each genre should have a count property
      expect(props.initialYourLibGenre[0]).toHaveProperty("genre");
      expect(props.initialYourLibGenre[0]).toHaveProperty("count");
    });

    it("passes empty array for yourLibGenre when the library is empty", async () => {
      mockGetOwnedGames.mockResolvedValue([]);
      render(await ComparePage());

      const [[props]] = MockClient.mock.calls;
      expect(props.initialYourLibGenre).toEqual([]);
    });

    it("fetches and passes friends genre distribution", async () => {
      mockGetOwnedGames
        .mockResolvedValueOnce([]) // user's own library (yourLib fetch)
        .mockResolvedValueOnce([
          // friend's library
          { appid: 730, name: "CS2", playtime_forever: 100 },
        ]);
      mockGetFriendList.mockResolvedValue([{ steamid: "friend1" }]);
      mockGetGenres.mockResolvedValue(new Map([[730, ["Action"]]]));

      render(await ComparePage());

      const [[props]] = MockClient.mock.calls;
      expect(props.initialFriendsGenre.length).toBeGreaterThan(0);
    });

    it("passes empty array for friendsGenre when the user has no friends", async () => {
      mockGetOwnedGames.mockResolvedValue([]);
      mockGetFriendList.mockResolvedValue([]);

      render(await ComparePage());

      const [[props]] = MockClient.mock.calls;
      expect(props.initialFriendsGenre).toEqual([]);
    });

    it("passes empty array for yourLibGenre when getSteamOwnedGames throws", async () => {
      mockGetOwnedGames.mockRejectedValue(new Error("Steam API error"));

      render(await ComparePage());

      const [[props]] = MockClient.mock.calls;
      expect(props.initialYourLibGenre).toEqual([]);
    });

    it("passes empty array for friendsGenre when getSteamFriendList throws", async () => {
      mockGetOwnedGames.mockResolvedValue([]);
      mockGetFriendList.mockRejectedValue(new Error("Friends API error"));

      render(await ComparePage());

      const [[props]] = MockClient.mock.calls;
      expect(props.initialFriendsGenre).toEqual([]);
    });

    it("calls both getSteamOwnedGames and getSteamFriendList (parallel Phase 1 fetches)", async () => {
      mockGetOwnedGames.mockResolvedValue([]);

      render(await ComparePage());

      expect(mockGetOwnedGames).toHaveBeenCalled();
      expect(mockGetFriendList).toHaveBeenCalledWith(STEAM_ID);
    });
  });
});
