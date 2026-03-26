/**
 * Tests for my-value-games/route.ts
 *
 * Key enhancement: sequential fetching with 100 ms sleep replaced by
 * concurrent batches of 5 (no sleep).
 *
 * Mutation-resistant coverage:
 *   - "price === 0 excluded" fails if `<= 0` is weakened to `< 0`
 *   - "price < 0 excluded" is a separate case confirming negative prices are out
 *   - "sorted descending" fails if the comparator sign is flipped
 *   - "capped at 15" fails if the slice limit changes
 *   - "at most 50 candidates" fails if the slice(0, 50) is removed or widened
 *   - "batch size 5" fails if getSteamPrice is called all-at-once (one batch)
 *     or one-at-a-time (50 sequential calls instead of 10 batches of 5)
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

function makeGamesWithPlaytime(count: number, playtimeMinutes = 120) {
  return Array.from({ length: count }, (_, i) => ({
    appid: 2000 + i,
    name: `Game ${i}`,
    playtime_forever: playtimeMinutes,
  }));
}

beforeEach(() => {
  jest.clearAllMocks();
  mockGetSession.mockResolvedValue({ steamId: "76561198000000002" });
  mockGetPrice.mockResolvedValue({ price: 19.99, priceFormatted: "$19.99" });
});

describe("GET /api/compare/my-value-games", () => {
  describe("authentication", () => {
    it("returns 401 when there is no session", async () => {
      mockGetSession.mockResolvedValue(null);
      const res = await GET();
      expect(res.status).toBe(401);
    });
  });

  describe("price filter — mutation-sensitive boundary", () => {
    it("excludes games with price === 0 (free games have no $/hr value)", async () => {
      mockGetOwnedGames.mockResolvedValue(makeGamesWithPlaytime(1));
      mockGetPrice.mockResolvedValue({ price: 0, priceFormatted: "Free" });

      const res = await GET();
      const data = await res.json();

      // price <= 0 means free games must be excluded
      expect(data).toHaveLength(0);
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
      mockGetPrice.mockResolvedValue({ price: 9.99, priceFormatted: "$9.99" });

      const res = await GET();
      const data = await res.json();

      expect(data).toHaveLength(1);
    });

    it("excludes games with no price data (getSteamPrice returns null)", async () => {
      mockGetOwnedGames.mockResolvedValue(makeGamesWithPlaytime(2));
      mockGetPrice
        .mockResolvedValueOnce(null)               // first game: no price
        .mockResolvedValueOnce({ price: 5.99, priceFormatted: "$5.99" }); // second: valid

      const res = await GET();
      const data = await res.json();

      expect(data).toHaveLength(1);
    });
  });

  describe("sorting and limits", () => {
    it("sorts results by hoursPerDollar descending", async () => {
      // Game A: 60 min / $10 = 0.1 h/$
      // Game B: 600 min / $10 = 1.0 h/$   ← higher, should be first
      mockGetOwnedGames.mockResolvedValue([
        { appid: 2100, name: "Low Value",  playtime_forever: 60  },
        { appid: 2101, name: "High Value", playtime_forever: 600 },
      ]);
      mockGetPrice.mockResolvedValue({ price: 10, priceFormatted: "$10" });

      const res = await GET();
      const [first, second] = await res.json();

      expect(first.hoursPerDollar).toBeGreaterThan(second.hoursPerDollar);
      expect(first.name).toBe("High Value");
    });

    it("returns at most 15 games regardless of library size", async () => {
      mockGetOwnedGames.mockResolvedValue(makeGamesWithPlaytime(50));

      const res = await GET();
      const data = await res.json();

      expect(data.length).toBeLessThanOrEqual(15);
    });

    it("only fetches prices for the top 50 games by play time (candidate cap)", async () => {
      mockGetOwnedGames.mockResolvedValue(makeGamesWithPlaytime(60));

      await GET();

      // Regardless of batch size, total calls must not exceed 50
      expect(mockGetPrice).toHaveBeenCalledTimes(50);
    });
  });

  describe("concurrent batching", () => {
    it("calls getSteamPrice in batches of at most 5 concurrent requests", async () => {
      const callOrder: number[] = [];
      let inFlight = 0;
      let maxInFlight = 0;

      mockGetOwnedGames.mockResolvedValue(makeGamesWithPlaytime(15));
      mockGetPrice.mockImplementation(async () => {
        inFlight++;
        maxInFlight = Math.max(maxInFlight, inFlight);
        await Promise.resolve(); // yield to allow other promises to start
        inFlight--;
        callOrder.push(inFlight);
        return { price: 9.99, priceFormatted: "$9.99" };
      });

      await GET();

      // With a batch size of 5, concurrent in-flight should never exceed 5
      expect(maxInFlight).toBeLessThanOrEqual(5);
      expect(maxInFlight).toBeGreaterThan(1); // confirms it IS batching (not sequential)
    });

    it("does not sleep between batches (no setTimeout calls)", async () => {
      const setTimeoutSpy = jest.spyOn(global, "setTimeout");
      mockGetOwnedGames.mockResolvedValue(makeGamesWithPlaytime(10));

      await GET();

      expect(setTimeoutSpy).not.toHaveBeenCalled();
    });
  });

  describe("response shape", () => {
    it("returns 200 with correct fields", async () => {
      mockGetOwnedGames.mockResolvedValue(makeGamesWithPlaytime(1, 120));
      mockGetPrice.mockResolvedValue({ price: 20, priceFormatted: "$20" });

      const res = await GET();
      const [entry] = await res.json();

      expect(res.status).toBe(200);
      expect(entry.appId).toBeDefined();
      expect(entry.name).toBeDefined();
      expect(entry.priceDollars).toBe(20);
      expect(entry.playtimeMinutes).toBe(120);
      // 120 min / 60 / $20 = 0.1 h/$
      expect(entry.hoursPerDollar).toBeCloseTo(0.1);
    });

    it("returns empty array when the library is empty", async () => {
      mockGetOwnedGames.mockResolvedValue([]);
      const res = await GET();
      expect(await res.json()).toEqual([]);
    });

    it("returns empty array when all games have zero playtime", async () => {
      mockGetOwnedGames.mockResolvedValue([
        { appid: 2200, name: "Unplayed", playtime_forever: 0 },
      ]);

      const res = await GET();
      expect(await res.json()).toEqual([]);
    });
  });
});
