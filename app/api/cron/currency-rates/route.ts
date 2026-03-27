import { NextResponse } from 'next/server';
import { fetchAndStoreRates } from '@/lib/currency-rates';

/** Fetches daily rates from Frankfurter and stores them. Call via cron (e.g. daily at 17:00 CET). */
export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { date, updated } = await fetchAndStoreRates();
    return NextResponse.json({ ok: true, date, updated });
  } catch (err) {
    console.error('Currency rates fetch failed:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
