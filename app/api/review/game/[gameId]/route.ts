import { NextResponse, NextRequest } from 'next/server';
import { getReviewByGameId } from '@crud';

export async function GET(request: NextRequest, { params }: { params: Promise<{ gameId: string }> }) {
    const gameId = Number((await params).gameId);
    if (!Number.isInteger(gameId)) {
        return NextResponse.json({ error: 'Invalid gameId' }, { status: 400 });
    }

    let review;
    try {
        review = await getReviewByGameId(gameId);
    } catch (e) {
        console.error('getReviewByGameId error', e);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
    return NextResponse.json({ review: review });
}