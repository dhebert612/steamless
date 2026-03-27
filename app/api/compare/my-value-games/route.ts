import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getSteamOwnedGames, getSteamPrice } from "@/lib/steam-api";

export const dynamic = "force-dynamic";

export interface MyValueGameEntry {
  appId: number;
  name: string;
  priceDollars: number;
  playtimeMinutes: number;
  hoursPerDollar: number;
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

    const candidates = withPlaytime.slice(0, 50);
    const BATCH = 5;
    const settled: MyValueGameEntry[] = [];

    for (let i = 0; i < candidates.length; i += BATCH) {
      const batch = candidates.slice(i, i + BATCH);
      const priceResults = await Promise.all(batch.map((g) => getSteamPrice(g.appid)));
      for (let j = 0; j < batch.length; j++) {
        const g = batch[j];
        const price = priceResults[j]?.price ?? 0;
        if (price <= 0) continue;
        settled.push({
          appId: g.appid,
          name: g.name,
          priceDollars: price,
          playtimeMinutes: g.playtime_forever,
          hoursPerDollar: g.playtime_forever / 60 / price,
        });
      }
    }
    const results = settled;

    results.sort((a, b) => b.hoursPerDollar - a.hoursPerDollar);
    const top = results.slice(0, 15);

    return NextResponse.json(top, {
      headers: {
        "Cache-Control": "private, max-age=300, stale-while-revalidate=600",
      },
    });
  } catch (e) {
    console.error("My value games API failed:", e);
    return NextResponse.json(
      { error: "Failed to fetch data" },
      { status: 500 }
    );
  }
}
