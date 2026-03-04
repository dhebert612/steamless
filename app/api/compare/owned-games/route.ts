import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getSteamOwnedGames } from "@/lib/steam-api";

export const dynamic = "force-dynamic";

export interface OwnedGameOption {
  appId: number;
  name: string;
  playtimeMinutes: number;
}

export async function GET() {
  const session = await getSession();
  if (!session?.steamId) {
    return NextResponse.json(
      { error: "Sign in with Steam to view your library" },
      { status: 401 }
    );
  }

  try {
    const owned = await getSteamOwnedGames(session.steamId);
    if (!owned || owned.length === 0) {
      return NextResponse.json(
        { games: [] },
        { headers: { "Cache-Control": "private, max-age=300" } }
      );
    }

    const games: OwnedGameOption[] = owned
      .filter((g) => g.playtime_forever > 0)
      .sort((a, b) => b.playtime_forever - a.playtime_forever)
      .slice(0, 200)
      .map((g) => ({
        appId: g.appid,
        name: g.name,
        playtimeMinutes: g.playtime_forever,
      }));

    return NextResponse.json(
      { games },
      {
        headers: {
          "Cache-Control": "private, max-age=300, stale-while-revalidate=600",
        },
      }
    );
  } catch (e) {
    console.error("Owned games API failed:", e);
    return NextResponse.json(
      { error: "Failed to fetch library" },
      { status: 500 }
    );
  }
}
