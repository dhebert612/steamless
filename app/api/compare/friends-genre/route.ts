import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getSteamOwnedGames, getSteamFriendList } from "@/lib/steam-api";
import { getGenresForGames } from "@/lib/crud";

export const dynamic = "force-dynamic";

const MAX_FRIENDS = 15;

export interface FriendsGenreEntry {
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
    const appIdToPlaytime = new Map<number, number>();
    for (const lib of friendLibraries) {
      if (!lib) continue;
      for (const g of lib) {
        if (g.playtime_forever > 0) {
          allAppIds.add(g.appid);
          const prev = appIdToPlaytime.get(g.appid) ?? 0;
          appIdToPlaytime.set(g.appid, prev + g.playtime_forever);
        }
      }
    }

    const appIds = Array.from(allAppIds);
    const genresMap = await getGenresForGames(appIds);

    const playtimeByGenre = new Map<string, number>();
    for (const appId of appIds) {
      const genres = genresMap.get(appId);
      const playtime = appIdToPlaytime.get(appId) ?? 0;
      if (!genres || genres.length === 0 || playtime <= 0) continue;
      for (const genre of genres) {
        const key = genre.trim() || "Unknown";
        playtimeByGenre.set(key, (playtimeByGenre.get(key) ?? 0) + playtime);
      }
    }

    const result: FriendsGenreEntry[] = Array.from(playtimeByGenre.entries())
      .map(([genre, playtimeMinutes]) => ({ genre, playtimeMinutes }))
      .filter((e) => e.genre && e.playtimeMinutes > 0)
      .sort((a, b) => b.playtimeMinutes - a.playtimeMinutes)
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
