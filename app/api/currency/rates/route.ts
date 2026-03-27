import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

/** Returns stored currency rates (units per 1 USD). Cached for 1 hour. */
export async function GET() {
  try {
    const rows = await prisma.currencyRate.findMany();
    const rates: Record<string, number> = {};
    for (const r of rows) {
      rates[r.code] = r.rateToUsd;
    }
    return NextResponse.json(rates, {
      headers: {
        'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
      },
    });
  } catch (err) {
    console.error('Currency rates fetch failed:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
