import { NextResponse, NextRequest } from "next/server";
import { getAllTrendingData, TrendingGame } from "@crud";
import { getSteamPrice } from "@/lib/steam-api";
import { isValidCurrency, DEFAULT_CURRENCY } from "@/lib/currency";

async function enrichWithSteamPrices(
  games: TrendingGame[],
  cc: string
): Promise<(TrendingGame & { priceFormatted?: string })[]> {
  return Promise.all(
    games.map(async (game) => {
      const steamPrice = await getSteamPrice(game.id, cc);
      return {
        ...game,
        price: steamPrice?.price ?? game.price,
        priceFormatted: steamPrice?.priceFormatted,
      };
    })
  );
}

export async function GET(request: NextRequest) {
  const rawCc = request.cookies.get("currency")?.value ?? DEFAULT_CURRENCY;
  const cc = isValidCurrency(rawCc) ? rawCc : DEFAULT_CURRENCY;

  try {
    const trendingData = await getAllTrendingData();
    const [mostActive, mostDiscussed, bestReviewed, newReleases, budgetPicks] =
      await Promise.all([
        enrichWithSteamPrices(trendingData.mostActive, cc),
        enrichWithSteamPrices(trendingData.mostDiscussed, cc),
        enrichWithSteamPrices(trendingData.bestReviewed, cc),
        enrichWithSteamPrices(trendingData.newReleases, cc),
        enrichWithSteamPrices(trendingData.budgetPicks, cc),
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
