import { NextResponse } from "next/server";
import { getGenreDistribution } from "@/lib/crud";

export const dynamic = "force-dynamic";

const CACHE_MAX_AGE = 300; // 5 minutes

export async function GET() {
  try {
    const data = await getGenreDistribution();
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": `public, s-maxage=${CACHE_MAX_AGE}, stale-while-revalidate=${CACHE_MAX_AGE * 2}`,
      },
    });
  } catch (e) {
    console.error("Genre distribution API failed:", e);
    return NextResponse.json(
      { error: "Failed to fetch genre distribution" },
      { status: 500 }
    );
  }
}
