import { NextRequest, NextResponse } from "next/server";
import { getSteamOwnedGames } from "@/lib/steam-api";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export interface CatalogValueResponse {
  totalValue: number;
  gameCount: number;
  /** Number of owned games that had a price in our catalog */
  pricedGameCount: number;
}

/**
 * Returns the total catalog value of a user's Steam library.
 * Uses DB prices for games in our catalog. Accepts steamId for any profile view.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const steamId = searchParams.get("steamId");
  if (!steamId) {
    return NextResponse.json({ error: "steamId required" }, { status: 400 });
  }

  try {
    const owned = await getSteamOwnedGames(steamId);
    if (!owned || owned.length === 0) {
      return NextResponse.json(
        { totalValue: 0, gameCount: 0, pricedGameCount: 0 } satisfies CatalogValueResponse,
        { headers: { "Cache-Control": "private, max-age=300" } }
      );
    }

    const appIds = owned.map((g) => g.appid);
    const gamesWithPrice = await prisma.game.findMany({
      where: { id: { in: appIds } },
      select: { id: true, price: true },
    });

    let totalValue = 0;
    for (const g of gamesWithPrice) {
      const p = Number(g.price);
      if (p > 0) totalValue += p;
    }

    return NextResponse.json(
      {
        totalValue: Math.round(totalValue * 100) / 100,
        gameCount: owned.length,
        pricedGameCount: gamesWithPrice.length,
      } satisfies CatalogValueResponse,
      {
        headers: {
          "Cache-Control": "private, max-age=300, stale-while-revalidate=600",
        },
      }
    );
  } catch (e) {
    console.error("Catalog value API failed:", e);
    return NextResponse.json(
      { error: "Failed to fetch catalog value" },
      { status: 500 }
    );
  }
}
