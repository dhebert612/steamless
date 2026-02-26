import { NextResponse } from 'next/server';
import { getGamesByName } from "@/lib/crud";
import { getCachedJson, setCachedJson } from "@/lib/redis-cache";
import type { Game } from "@prisma/client";

const THIRTY_DAYS_SECONDS = 30 * 24 * 60 * 60; // 2592000

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const name = (searchParams.get('name') || '').trim();

    const cacheKey = `game:byName:${encodeURIComponent(name.toLowerCase())}`;

    // Try Redis cache first when a name was provided
    if (name) {
      const cached = await getCachedJson<Game[]>(cacheKey);
      if (cached) return NextResponse.json({ game: cached, cached: true }, { headers: { 'x-cache': 'HIT' } });
    }

    const game = await getGamesByName(name);

    // Cache the result (including empty arrays) for 30 days when name provided
    if (name) await setCachedJson(cacheKey, game, THIRTY_DAYS_SECONDS);

    return NextResponse.json({ game: game }, { headers: { 'x-cache': 'MISS' } });
  } catch (err) {
    console.error('Full error:', err);
    return NextResponse.json(
      {
        message: "Server Error: " + (err as Error).message,
        stack: process.env.NODE_ENV === 'development' ? (err as Error).stack : undefined
      },
      { status: 500 }
    );
  }
}