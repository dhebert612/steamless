import { NextResponse } from 'next/server';
import { unstable_cache } from 'next/cache';
import { getGamesByName } from "@/lib/crud";

const THIRTY_DAYS_SECONDS = 30 * 24 * 60 * 60; // 2592000

const getCachedGamesByName = unstable_cache(
  async (name: string) => {
    return await getGamesByName(name);
  },
  ['games-by-name'],
  { revalidate: THIRTY_DAYS_SECONDS }
);

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const name = (searchParams.get('name') || '').trim();

    if (!name) {
      const game = await getGamesByName(name);
      return NextResponse.json({ game });
    }

    const game = await getCachedGamesByName(name);
    return NextResponse.json({ game, cached: true });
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