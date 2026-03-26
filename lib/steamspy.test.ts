/**
 * Tests for lib/steamspy.ts
 *
 * Focuses on isSteamSpyPlaytimeCached — the cache-check helper added to avoid
 * unconditional sleeps in routes.
 *
 * Mutation-resistant coverage:
 *   - "returns false before fetch" fails if the condition is inverted
 *   - "returns true after fetch" fails if `&&` is changed to `||`
 *   - "returns false for a different appId" fails if the function ignores the argument
 *   - "boundary: 1ms before expiry" + "1ms after expiry" together pin the
 *     `<` operator in isCacheValid; changing it to `<=` breaks one of the pair
 *   - "null result not cached" fails if getSteamSpyPlaytime caches failed lookups
 */

import { getSteamSpyPlaytime, isSteamSpyPlaytimeCached } from "./steamspy";

const validSteamSpyResponse = {
  average_forever: 500,
  median_forever: 300,
  average_2weeks: 100,
  median_2weeks: 80,
};

// Use high IDs unlikely to collide with any other test in this file
const ID_NOT_FETCHED  = 900_001;
const ID_FETCHED      = 900_002;
const ID_OTHER        = 900_003;
const ID_EXPIRY       = 900_004;
const ID_INVALID_DATA = 900_005;

beforeEach(() => {
  jest.spyOn(global, "fetch").mockReset();
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe("isSteamSpyPlaytimeCached", () => {
  it("returns false for an appId that has never been fetched", () => {
    expect(isSteamSpyPlaytimeCached(ID_NOT_FETCHED)).toBe(false);
  });

  it("returns true after getSteamSpyPlaytime successfully fetches and caches", async () => {
    jest.spyOn(global, "fetch").mockResolvedValueOnce({
      json: async () => validSteamSpyResponse,
    } as Response);

    await getSteamSpyPlaytime(ID_FETCHED);

    expect(isSteamSpyPlaytimeCached(ID_FETCHED)).toBe(true);
  });

  it("returns false for a different appId than the one that was cached", async () => {
    jest.spyOn(global, "fetch").mockResolvedValueOnce({
      json: async () => validSteamSpyResponse,
    } as Response);

    await getSteamSpyPlaytime(ID_FETCHED);

    // ID_OTHER was never fetched — must still return false
    expect(isSteamSpyPlaytimeCached(ID_OTHER)).toBe(false);
  });

  describe("cache expiry (24 h TTL)", () => {
    it("returns true 1 ms before the TTL expires", async () => {
      jest.useFakeTimers();
      jest.spyOn(global, "fetch").mockResolvedValueOnce({
        json: async () => validSteamSpyResponse,
      } as Response);

      await getSteamSpyPlaytime(ID_EXPIRY);
      expect(isSteamSpyPlaytimeCached(ID_EXPIRY)).toBe(true);

      jest.advanceTimersByTime(24 * 60 * 60 * 1000 - 1);
      expect(isSteamSpyPlaytimeCached(ID_EXPIRY)).toBe(true);
    });

    it("returns false exactly at the TTL boundary (1 ms after)", async () => {
      jest.useFakeTimers();
      jest.spyOn(global, "fetch").mockResolvedValueOnce({
        json: async () => validSteamSpyResponse,
      } as Response);

      await getSteamSpyPlaytime(ID_EXPIRY);

      jest.advanceTimersByTime(24 * 60 * 60 * 1000);
      expect(isSteamSpyPlaytimeCached(ID_EXPIRY)).toBe(false);
    });
  });

  it("returns false when the fetch returned invalid data (null result not cached)", async () => {
    jest.spyOn(global, "fetch").mockResolvedValueOnce({
      json: async () => ({ no_playtime_fields: true }),
    } as Response);

    const result = await getSteamSpyPlaytime(ID_INVALID_DATA);

    expect(result).toBeNull();
    expect(isSteamSpyPlaytimeCached(ID_INVALID_DATA)).toBe(false);
  });
});
