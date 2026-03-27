import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getSteamOwnedGames } from "@/lib/steam-api";
import { getSteamSpyPlaytime, isSteamSpyPlaytimeCached } from "@/lib/steamspy";

export const dynamic = "force-dynamic";

export interface PersonalVsSteamSpyEntry {
  appId: number;
  name: string;
  yourPlaytimeMinutes: number;
  steamSpyAverageMinutes: number | null;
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

    const sorted = [...owned]
      .filter((g) => g.playtime_forever > 0)
      .sort((a, b) => b.playtime_forever - a.playtime_forever)
      .slice(0, 10);

    const results: PersonalVsSteamSpyEntry[] = [];

    for (const g of sorted) {
      const wasCached = isSteamSpyPlaytimeCached(g.appid);
      const steamSpy = await getSteamSpyPlaytime(g.appid);
      results.push({
        appId: g.appid,
        name: g.name,
        yourPlaytimeMinutes: g.playtime_forever,
        steamSpyAverageMinutes: steamSpy?.averageForever ?? null,
      });
      if (!wasCached) await new Promise((r) => setTimeout(r, 700));
    }

    return NextResponse.json(results, {
      headers: {
        "Cache-Control": "private, max-age=300, stale-while-revalidate=600",
      },
    });
  } catch (e) {
    console.error("Personal vs SteamSpy API failed:", e);
    return NextResponse.json(
      { error: "Failed to fetch data" },
      { status: 500 }
    );
  }
}
