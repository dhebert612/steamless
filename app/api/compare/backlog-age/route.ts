import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getSteamOwnedGames } from "@/lib/steam-api";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export interface BacklogAgeEntry {
  year: number;
  count: number;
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

    const appIds = owned.map((g) => g.appid);
    const games = await prisma.game.findMany({
      where: { id: { in: appIds } },
      select: { id: true, releaseDate: true },
    });

    const gamesByYear = new Map<number, number>();
    const now = new Date();
    const currentYear = now.getFullYear();

    for (const g of games) {
      const date = g.releaseDate instanceof Date ? g.releaseDate : new Date(g.releaseDate);
      const year = date.getFullYear();
      if (Number.isFinite(year) && year <= currentYear) {
        gamesByYear.set(year, (gamesByYear.get(year) ?? 0) + 1);
      }
    }

    const years = Array.from(gamesByYear.keys());
    const minYear = years.length > 0
      ? Math.min(...years, currentYear - 25)
      : currentYear - 15;
    const startYear = Math.max(minYear, 1995);
    const result: BacklogAgeEntry[] = [];
    for (let y = startYear; y <= currentYear; y++) {
      result.push({ year: y, count: gamesByYear.get(y) ?? 0 });
    }

    return NextResponse.json(result, {
      headers: {
        "Cache-Control": "private, max-age=300, stale-while-revalidate=600",
      },
    });
  } catch (e) {
    console.error("Backlog age API failed:", e);
    return NextResponse.json(
      { error: "Failed to fetch data" },
      { status: 500 }
    );
  }
}
