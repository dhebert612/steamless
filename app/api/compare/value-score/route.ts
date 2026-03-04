import { NextResponse } from "next/server";
import { getTopValueGames } from "@/lib/steamspy-top";

export const dynamic = "force-dynamic";

const CACHE_MAX_AGE = 3600; // 1 hour

export async function GET() {
  try {
    const data = await getTopValueGames(15);
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": `public, s-maxage=${CACHE_MAX_AGE}, stale-while-revalidate=${CACHE_MAX_AGE * 2}`,
      },
    });
  } catch (e) {
    console.error("Value score API failed:", e);
    return NextResponse.json(
      { error: "Failed to fetch value score data" },
      { status: 500 }
    );
  }
}
