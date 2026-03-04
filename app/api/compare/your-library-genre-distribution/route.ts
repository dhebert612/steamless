import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getSteamOwnedGames } from "@/lib/steam-api";
import { getGenresForGames } from "@/lib/crud";
import type { GenreCount } from "@/lib/crud";

export const dynamic = "force-dynamic";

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

    const appIds = owned.map((g) => g.appid);
    const genresMap = await getGenresForGames(appIds);

    const libCounts = new Map<string, number>();
    for (const g of owned) {
      const genres = genresMap.get(g.appid);
      if (!genres || genres.length === 0) continue;
      for (const genre of genres) {
        const key = genre.trim() || "Unknown";
        libCounts.set(key, (libCounts.get(key) ?? 0) + 1);
      }
    }

    const result: GenreCount[] = Array.from(libCounts.entries())
      .map(([genre, count]) => ({ genre, count }))
      .filter((g) => g.genre && g.count > 0)
      .sort((a, b) => b.count - a.count);

    return NextResponse.json(result, {
      headers: {
        "Cache-Control": "private, max-age=300, stale-while-revalidate=600",
      },
    });
  } catch (e) {
    console.error("Your library genre distribution API failed:", e);
    return NextResponse.json(
      { error: "Failed to fetch data" },
      { status: 500 }
    );
  }
}
