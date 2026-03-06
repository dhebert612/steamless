import { NextResponse } from "next/server";
import { getSteamSpyPlaytimeFullByGenres } from "@/lib/steamspy-genre";

export const dynamic = "force-dynamic";

const CACHE_MAX_AGE = 3600; // 1 hour - SteamSpy refreshes daily

export async function GET() {
  try {
    const data = await getSteamSpyPlaytimeFullByGenres();
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": `public, s-maxage=${CACHE_MAX_AGE}, stale-while-revalidate=${CACHE_MAX_AGE * 2}`,
      },
    });
  } catch (e) {
    console.error("Playtime by genre API failed:", e);
    return NextResponse.json(
      { error: "Failed to fetch playtime data" },
      { status: 500 }
    );
  }
}
