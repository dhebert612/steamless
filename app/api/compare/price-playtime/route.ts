import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getSteamOwnedGames, getSteamPrice } from "@/lib/steam-api";

export const dynamic = "force-dynamic";

export interface PricePlaytimeEntry {
  appId: number;
  name: string;
  priceDollars: number;
  playtimeHours: number;
}

export async function GET() {
  const session = await getSession();
  if (!session?.steamId) {
    return NextResponse.json(
      { error: "Sign in with Steam to view this chart" },
      { status: 401 }
    );
  }

  try {
    const owned = await getSteamOwnedGames(session.steamId);
    if (!owned || owned.length === 0) {
      return NextResponse.json([], {
        headers: { "Cache-Control": "private, max-age=300" },
      });
    }

    const withPlaytime = owned.filter((g) => g.playtime_forever > 0);
    if (withPlaytime.length === 0) {
      return NextResponse.json([], {
        headers: { "Cache-Control": "private, max-age=300" },
      });
    }

    const results: PricePlaytimeEntry[] = [];
    const toFetch = withPlaytime.slice(0, 80);
    for (const g of toFetch) {
      const priceData = await getSteamPrice(g.appid);
      const price = priceData?.price ?? 0;
      if (price < 0) continue;

      results.push({
        appId: g.appid,
        name: g.name,
        priceDollars: price,
        playtimeHours: g.playtime_forever / 60,
      });
      await new Promise((r) => setTimeout(r, 80));
    }

    return NextResponse.json(results, {
      headers: {
        "Cache-Control": "private, max-age=300, stale-while-revalidate=600",
      },
    });
  } catch (e) {
    console.error("Price playtime API failed:", e);
    return NextResponse.json(
      { error: "Failed to fetch data" },
      { status: 500 }
    );
  }
}
