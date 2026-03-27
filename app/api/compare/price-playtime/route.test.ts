/**
 * Tests for price-playtime/route.ts
 *
 * Key enhancement: sequential fetching with 80 ms sleep replaced by
 * concurrent batches of 5.
 *
 * IMPORTANT DISTINCTION from my-value-games:
 *   price-playtime uses `if (price < 0) continue`  — free games (price === 0) ARE included.
 *   my-value-games  uses `if (price <= 0) continue` — free games are excluded.
 *
 * Mutation-resistant coverage:
 *   - "free game included" fails if `< 0` is tightened to `<= 0`
 *   - "negative price excluded" ensures the filter still does something
 *   - "capped at 80 candidates" fails if the slice limit changes
 *   - "no sleep" confirms the sequential sleep was removed
 *   - "batch ≤ 5 concurrent" confirms batching behaviour
 */

jest.mock("@/lib/session", () => ({ getSession: jest.fn() }));
jest.mock("@/lib/steam-api", () => ({
  getSteamOwnedGames: jest.fn(),
  getSteamPrice: jest.fn(),
}));

import { GET } from "./route";
import { getSession } from "@/lib/session";
import { getSteamOwnedGames, getSteamPrice } from "@/lib/steam-api";

const mockGetSession = getSession as jest.Mock;
const mockGetOwnedGames = getSteamOwnedGames as jest.Mock;
const mockGetPrice = getSteamPrice as jest.Mock;

function makeGamesWithPlaytime(count: number, playtime = 120) {
  return Array.from({ length: count }, (_, i) => ({
    appid: 3000 + i,
    name: `Game ${i}`,
    playtime_forever: playtime,
  }));
}

beforeEach(() => {
  jest.clearAllMocks();
  mockGetSession.mockResolvedValue({ steamId: "76561198000000003" });
  mockGetPrice.mockResolvedValue({ price: 9.99, priceFormatted: "$9.99" });
});

describe("GET /api/compare/price-playtime", () => {
  describe("authentication", () => {
    it("returns 401 when there is no session", async () => {
      mockGetSession.mockResolvedValue(null);
      const res = await GET();
      expect(res.status).toBe(401);
    });
  });

  describe("price filter — critical distinction from my-value-games", () => {
    it("INCLUDES free games (price === 0) — filter is `< 0`, not `<= 0`", async () => {
      mockGetOwnedGames.mockResolvedValue(makeGamesWithPlaytime(1));
      mockGetPrice.mockResolvedValue({ price: 0, priceFormatted: "Free" });

      const res = await GET();
      const data = await res.json();

      // price-playtime shows free games on the scatter plot
      expect(data).toHaveLength(1);
      expect(data[0].priceDollars).toBe(0);
    });

    it("excludes games with a negative price", async () => {
      mockGetOwnedGames.mockResolvedValue(makeGamesWithPlaytime(1));
      mockGetPrice.mockResolvedValue({ price: -1, priceFormatted: "" });

      const res = await GET();
      const data = await res.json();

      expect(data).toHaveLength(0);
    });

    it("includes games with a positive price", async () => {
      mockGetOwnedGames.mockResolvedValue(makeGamesWithPlaytime(1));
      mockGetPrice.mockResolvedValue({ price: 29.99, priceFormatted: "$29.99" });

      const res = await GET();
      const data = await res.json();

      expect(data).toHaveLength(1);
    });
  });

  describe("candidate cap", () => {
    it("fetches prices for at most 80 games even if the library is larger", async () => {
      mockGetOwnedGames.mockResolvedValue(makeGamesWithPlaytime(100));

      await GET();

      expect(mockGetPrice).toHaveBeenCalledTimes(80);
    });

    it("processes all games when the library is smaller than the cap", async () => {
      mockGetOwnedGames.mockResolvedValue(makeGamesWithPlaytime(10));

      await GET();

      expect(mockGetPrice).toHaveBeenCalledTimes(10);
    });
  });

  describe("concurrent batching", () => {
    it("does not sleep between fetches (no setTimeout)", async () => {
      const setTimeoutSpy = jest.spyOn(global, "setTimeout");
      mockGetOwnedGames.mockResolvedValue(makeGamesWithPlaytime(10));

      await GET();

      expect(setTimeoutSpy).not.toHaveBeenCalled();
    });

    it("never has more than 5 concurrent getSteamPrice calls", async () => {
      let inFlight = 0;
      let maxInFlight = 0;

      mockGetOwnedGames.mockResolvedValue(makeGamesWithPlaytime(20));
      mockGetPrice.mockImplementation(async () => {
        inFlight++;
        maxInFlight = Math.max(maxInFlight, inFlight);
        await Promise.resolve();
        inFlight--;
        return { price: 9.99, priceFormatted: "$9.99" };
      });

      await GET();

      expect(maxInFlight).toBeLessThanOrEqual(5);
      expect(maxInFlight).toBeGreaterThan(1);
    });
  });

  describe("response shape", () => {
    it("returns 200 with correct fields", async () => {
      mockGetOwnedGames.mockResolvedValue(makeGamesWithPlaytime(1, 180));
      mockGetPrice.mockResolvedValue({ price: 15, priceFormatted: "$15" });

      const res = await GET();
      const [entry] = await res.json();

      expect(res.status).toBe(200);
      expect(entry.appId).toBeDefined();
      expect(entry.name).toBeDefined();
      expect(entry.priceDollars).toBe(15);
      // 180 min / 60 = 3 h
      expect(entry.playtimeHours).toBeCloseTo(3);
    });

    it("returns empty array when the library has no games with playtime", async () => {
      mockGetOwnedGames.mockResolvedValue([
        { appid: 3100, name: "Unplayed", playtime_forever: 0 },
      ]);
      const res = await GET();
      expect(await res.json()).toEqual([]);
    });
  });
});
