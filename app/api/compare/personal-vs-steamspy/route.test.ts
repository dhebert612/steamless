/**
 * Tests for personal-vs-steamspy/route.ts
 *
 * Key enhancement: the route now skips the 700 ms throttle sleep when the
 * SteamSpy result was already in the in-memory cache.
 *
 * Mutation-resistant coverage:
 *   - "all cached → 0 sleeps" fails if `!wasCached` is mutated to `wasCached`
 *   - "none cached → N sleeps" fails if the condition is removed entirely
 *   - "mixed cache" pins the per-item nature of the check (a single global
 *     flag instead of per-item would break this test)
 *   - "sleep delay is 700 ms" fails if the constant is changed
 *   - "unauthenticated → 401" fails if the auth guard is removed
 */

jest.mock("@/lib/session", () => ({ getSession: jest.fn() }));
jest.mock("@/lib/steam-api", () => ({ getSteamOwnedGames: jest.fn() }));
jest.mock("@/lib/steamspy", () => ({
  getSteamSpyPlaytime: jest.fn(),
  isSteamSpyPlaytimeCached: jest.fn(),
}));

import { GET } from "./route";
import { getSession } from "@/lib/session";
import { getSteamOwnedGames } from "@/lib/steam-api";
import { getSteamSpyPlaytime, isSteamSpyPlaytimeCached } from "@/lib/steamspy";

const mockGetSession = getSession as jest.Mock;
const mockGetSteamOwnedGames = getSteamOwnedGames as jest.Mock;
const mockGetSteamSpyPlaytime = getSteamSpyPlaytime as jest.Mock;
const mockIsCached = isSteamSpyPlaytimeCached as jest.Mock;

const STEAM_SPY_DATA = { averageForever: 600, medianForever: 400, average2Weeks: 0, median2Weeks: 0 };

function makeGames(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    appid: 1000 + i,
    name: `Game ${i}`,
    playtime_forever: (i + 1) * 60, // non-zero so they pass the filter
  }));
}

beforeEach(() => {
  jest.clearAllMocks();
  mockGetSession.mockResolvedValue({ steamId: "76561198000000001" });
  mockGetSteamSpyPlaytime.mockResolvedValue(STEAM_SPY_DATA);

  // Make setTimeout resolve immediately so the route doesn't actually wait
  jest.spyOn(global, "setTimeout").mockImplementation((fn: TimerHandler) => {
    if (typeof fn === "function") (fn as () => void)();
    return 0 as unknown as ReturnType<typeof setTimeout>;
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("GET /api/compare/personal-vs-steamspy", () => {
  describe("authentication", () => {
    it("returns 401 when there is no session", async () => {
      mockGetSession.mockResolvedValue(null);
      const res = await GET();
      expect(res.status).toBe(401);
    });

    it("returns 401 when the session has no steamId", async () => {
      mockGetSession.mockResolvedValue({});
      const res = await GET();
      expect(res.status).toBe(401);
    });
  });

  describe("throttle sleep — skipped when cached", () => {
    it("calls setTimeout 0 times when all games are already in the SteamSpy cache", async () => {
      mockGetSteamOwnedGames.mockResolvedValue(makeGames(3));
      mockIsCached.mockReturnValue(true); // every game is cached

      await GET();

      const sleepCalls = (global.setTimeout as jest.Mock).mock.calls.filter(
        ([, ms]: [unknown, number]) => ms === 700
      );
      expect(sleepCalls).toHaveLength(0);
    });

    it("calls setTimeout once per game when none are cached", async () => {
      const games = makeGames(3);
      mockGetSteamOwnedGames.mockResolvedValue(games);
      mockIsCached.mockReturnValue(false); // nothing cached

      await GET();

      const sleepCalls = (global.setTimeout as jest.Mock).mock.calls.filter(
        ([, ms]: [unknown, number]) => ms === 700
      );
      expect(sleepCalls).toHaveLength(games.length);
    });

    it("calls setTimeout only for the uncached games in a mixed scenario", async () => {
      // 4 games: first 2 cached, last 2 not
      mockGetSteamOwnedGames.mockResolvedValue(makeGames(4));
      mockIsCached
        .mockReturnValueOnce(true)  // game 0 — cached
        .mockReturnValueOnce(true)  // game 1 — cached
        .mockReturnValueOnce(false) // game 2 — not cached
        .mockReturnValueOnce(false);// game 3 — not cached

      await GET();

      const sleepCalls = (global.setTimeout as jest.Mock).mock.calls.filter(
        ([, ms]: [unknown, number]) => ms === 700
      );
      expect(sleepCalls).toHaveLength(2);
    });

    it("uses 700 ms as the sleep delay (not some other value)", async () => {
      mockGetSteamOwnedGames.mockResolvedValue(makeGames(1));
      mockIsCached.mockReturnValue(false);

      await GET();

      const call = (global.setTimeout as jest.Mock).mock.calls.find(
        ([, ms]: [unknown, number]) => ms === 700
      );
      expect(call).toBeDefined();
    });
  });

  describe("response shape", () => {
    it("returns 200 with one entry per game", async () => {
      const games = makeGames(3);
      mockGetSteamOwnedGames.mockResolvedValue(games);
      mockIsCached.mockReturnValue(true);

      const res = await GET();
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data).toHaveLength(3);
    });

    it("includes yourPlaytimeMinutes and steamSpyAverageMinutes in each entry", async () => {
      mockGetSteamOwnedGames.mockResolvedValue(makeGames(1));
      mockIsCached.mockReturnValue(true);

      const res = await GET();
      const [entry] = await res.json();

      expect(typeof entry.yourPlaytimeMinutes).toBe("number");
      expect(entry.steamSpyAverageMinutes).toBe(STEAM_SPY_DATA.averageForever);
    });

    it("returns empty array when the user owns no games", async () => {
      mockGetSteamOwnedGames.mockResolvedValue([]);
      const res = await GET();
      expect(await res.json()).toEqual([]);
    });

    it("limits results to the top 10 most-played games", async () => {
      // 12 games with playtime; only top 10 should be queried
      mockGetSteamOwnedGames.mockResolvedValue(makeGames(12));
      mockIsCached.mockReturnValue(true);

      await GET();

      expect(mockGetSteamSpyPlaytime).toHaveBeenCalledTimes(10);
    });
  });
});
