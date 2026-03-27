import { NextResponse } from "next/server";
import { getAllTrendingData, TrendingGame } from "@crud";
import { getSteamPrice } from "@/lib/steam-api";
import { CC_TO_CURRENCY, formatPriceByCc } from "@/lib/currency";
import { getEffectiveCurrency } from "@/lib/currency-session";
import { getRateToUsd, convertCurrency } from "@/lib/currency-rates";

async function enrichWithSteamPrices(
  games: TrendingGame[],
  cc: string,
  iso: string,
  rate: number | null
): Promise<(TrendingGame & { priceFormatted?: string })[]> {
  return Promise.all(
    games.map(async (game) => {
      const steamPrice = await getSteamPrice(game.id, cc);
      if (steamPrice && steamPrice.price === 0) {
        return { ...game, price: 0, priceFormatted: "Free" };
      }
      if (steamPrice) {
        const steamIso = steamPrice.currency?.toUpperCase();
        if (!steamIso || steamIso === iso) {
          return {
            ...game,
            price: steamPrice.price,
            priceFormatted: steamPrice.priceFormatted,
          };
        }
        const converted = await convertCurrency(steamPrice.price, steamIso, iso);
        if (converted != null) {
          return {
            ...game,
            price: converted,
            priceFormatted: formatPriceByCc(converted, cc),
          };
        }
      }
      const dbPrice = Number(game.price);
      if (dbPrice === 0) return { ...game, price: 0, priceFormatted: "Free" };
      if (rate == null) {
        // Rate not available — show USD price rather than mislabel the currency
        return { ...game, price: dbPrice, priceFormatted: formatPriceByCc(dbPrice, "us") };
      }
      const converted = dbPrice * rate;
      return {
        ...game,
        price: converted,
        priceFormatted: formatPriceByCc(converted, cc),
      };
    })
  );
}

export async function GET() {
  const cc = await getEffectiveCurrency();

  try {
    const iso = CC_TO_CURRENCY[cc] ?? "USD";
    const rate = iso !== "USD" ? await getRateToUsd(iso) : 1;

    const trendingData = await getAllTrendingData();
    const [mostActive, mostDiscussed, bestReviewed, newReleases, budgetPicks] =
      await Promise.all([
        enrichWithSteamPrices(trendingData.mostActive, cc, iso, rate),
        enrichWithSteamPrices(trendingData.mostDiscussed, cc, iso, rate),
        enrichWithSteamPrices(trendingData.bestReviewed, cc, iso, rate),
        enrichWithSteamPrices(trendingData.newReleases, cc, iso, rate),
        enrichWithSteamPrices(trendingData.budgetPicks, cc, iso, rate),
      ]);

    return NextResponse.json({
      mostActive,
      mostDiscussed,
      bestReviewed,
      newReleases,
      budgetPicks,
    });
  } catch (error) {
    console.error("Failed to fetch trending data:", error);
    return NextResponse.json(
      { error: "Failed to fetch trending data" },
      { status: 500 }
    );
  }
}
