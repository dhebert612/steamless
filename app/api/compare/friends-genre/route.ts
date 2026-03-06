import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getSteamOwnedGames, getSteamFriendList } from "@/lib/steam-api";
import { getGenresForGames } from "@/lib/crud";
import type { GenreCount } from "@/lib/crud";

export const dynamic = "force-dynamic";

const MAX_FRIENDS = 15;

export async function GET() {
  const session = await getSession();
  if (!session?.steamId) {
    return NextResponse.json(
      { error: "Sign in with Steam to view this chart" },
      { status: 401 }
    );
  }

  try {
    const friends = await getSteamFriendList(session.steamId);
    const friendIds = friends?.map((f) => f.steamid) ?? [];
    if (friendIds.length === 0) {
      return NextResponse.json([], {
        headers: { "Cache-Control": "private, max-age=300" },
      });
    }

    const toCheck = friendIds.slice(0, MAX_FRIENDS);
    const friendLibraries = await Promise.all(
      toCheck.map((fid) => getSteamOwnedGames(fid))
    );

    const allAppIds = new Set<number>();
    const appIdToCount = new Map<number, number>();
    for (const lib of friendLibraries) {
      if (!lib) continue;
      for (const g of lib) {
        allAppIds.add(g.appid);
        appIdToCount.set(g.appid, (appIdToCount.get(g.appid) ?? 0) + 1);
      }
    }

    const appIds = Array.from(allAppIds);
    const genresMap = await getGenresForGames(appIds);

    const countByGenre = new Map<string, number>();
    for (const appId of appIds) {
      const genres = genresMap.get(appId);
      const count = appIdToCount.get(appId) ?? 0;
      if (!genres || genres.length === 0 || count <= 0) continue;
      for (const genre of genres) {
        const key = genre.trim() || "Unknown";
        countByGenre.set(key, (countByGenre.get(key) ?? 0) + count);
      }
    }

    const result: GenreCount[] = Array.from(countByGenre.entries())
      .map(([genre, count]) => ({ genre, count }))
      .filter((e) => e.genre && e.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 12);

    return NextResponse.json(result, {
      headers: {
        "Cache-Control": "private, max-age=300, stale-while-revalidate=600",
      },
    });
  } catch (e) {
    console.error("Friends genre API failed:", e);
    return NextResponse.json(
      { error: "Failed to fetch data" },
      { status: 500 }
    );
  }
}
