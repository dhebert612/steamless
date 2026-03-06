import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getSteamOwnedGames } from "@/lib/steam-api";
import { getGenresForGames, getGenreDistribution } from "@/lib/crud";

export const dynamic = "force-dynamic";

export interface LibGenreMixEntry {
  genre: string;
  yourLibraryPercent: number;
  catalogPercent: number;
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
    const [owned, catalogDist] = await Promise.all([
      getSteamOwnedGames(session.steamId),
      getGenreDistribution(),
    ]);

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

    const libTotal = Array.from(libCounts.values()).reduce((a, b) => a + b, 0);
    const catalogTotal = catalogDist.reduce((a, b) => a + b.count, 0);

    if (libTotal === 0 || catalogTotal === 0) {
      return NextResponse.json([], {
        headers: { "Cache-Control": "private, max-age=300" },
      });
    }

    const catalogMap = new Map(catalogDist.map((g) => [g.genre, g.count]));
    const allGenres = new Set([...libCounts.keys(), ...catalogMap.keys()]);

    const result: LibGenreMixEntry[] = Array.from(allGenres)
      .filter((g) => g)
      .map((genre) => ({
        genre,
        yourLibraryPercent: ((libCounts.get(genre) ?? 0) / libTotal) * 100,
        catalogPercent: ((catalogMap.get(genre) ?? 0) / catalogTotal) * 100,
      }))
      .filter((e) => e.yourLibraryPercent > 0 || e.catalogPercent > 0)
      .sort((a, b) => Math.max(b.yourLibraryPercent, b.catalogPercent) - Math.max(a.yourLibraryPercent, a.catalogPercent))
      .slice(0, 12);

    return NextResponse.json(result, {
      headers: {
        "Cache-Control": "private, max-age=300, stale-while-revalidate=600",
      },
    });
  } catch (e) {
    console.error("Lib genre mix API failed:", e);
    return NextResponse.json(
      { error: "Failed to fetch data" },
      { status: 500 }
    );
  }
}
