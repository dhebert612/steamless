import { NextResponse } from 'next/server';
import { getGamesByName } from "@/lib/crud";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const name = (searchParams.get('name') || '').trim();

    const game = await getGamesByName(name);

    return NextResponse.json({ game: game });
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