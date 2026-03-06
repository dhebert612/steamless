import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getSteamOwnedGames } from "@/lib/steam-api";
import { getGenresForGames } from "@/lib/crud";

export const dynamic = "force-dynamic";

export interface MyPlaytimeByGenreEntry {
  genre: string;
  playtimeMinutes: number;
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

    const appIds = withPlaytime.map((g) => g.appid);
    const genresMap = await getGenresForGames(appIds);

    const playtimeByGenre = new Map<string, number>();
    for (const g of withPlaytime) {
      const genres = genresMap.get(g.appid);
      if (!genres || genres.length === 0) continue;
      for (const genre of genres) {
        const key = genre.trim() || "Unknown";
        playtimeByGenre.set(key, (playtimeByGenre.get(key) ?? 0) + g.playtime_forever);
      }
    }

    const result: MyPlaytimeByGenreEntry[] = Array.from(playtimeByGenre.entries())
      .map(([genre, playtimeMinutes]) => ({ genre, playtimeMinutes }))
      .filter((e) => e.genre && e.playtimeMinutes > 0)
      .sort((a, b) => b.playtimeMinutes - a.playtimeMinutes)
      .slice(0, 15);

    return NextResponse.json(result, {
      headers: {
        "Cache-Control": "private, max-age=300, stale-while-revalidate=600",
      },
    });
  } catch (e) {
    console.error("My playtime by genre API failed:", e);
    return NextResponse.json(
      { error: "Failed to fetch data" },
      { status: 500 }
    );
  }
}
