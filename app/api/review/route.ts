import { NextResponse, NextRequest } from 'next/server';
import { upsertReview, getReviews } from '@crud';
import { getSession } from '@/lib/session';

export async function GET() {
    const reviews = await getReviews();
    return NextResponse.json({ reviews: reviews });
}

export async function POST(request: NextRequest) {
    const url = new URL(request.url);
    const searchParams = url.searchParams;
    let currentUser;
    try{
        currentUser = await getSession();
        if(!currentUser){
            throw new Error("Please login to create review.");
        }
    } catch (e: unknown) {
        const errorMessage = e instanceof Error ? e.message : 'An unknown error occurred';
        return NextResponse.json({ error: errorMessage }, { status: 401 });
    }
    const reviewRaw = searchParams.get('review');
    const gameIdRaw = searchParams.get('gameId');

    if ( !gameIdRaw || reviewRaw === null || !currentUser.userId) {
        return NextResponse.json({ error: 'Missing required parameters' }, { status: 400 });
    }

    let review: boolean;
    if(reviewRaw === '1')
        review = true;
    else
        review = false;

    const gameId = Number(gameIdRaw);

    if (!Number.isInteger(gameId)) {
        return NextResponse.json({ error: 'gameId must be an integer' }, { status: 400 });
    }

    try {
        const result = await upsertReview(review, currentUser.userId, gameId);
        return NextResponse.json({
            success: true,
            created: result.created,
            reviewId: result.reviewId,
            message: result.created ? 'Review created successfully' : 'Review updated successfully'
        }, { status: result.created ? 201 : 200 });
    } catch (e) {
        console.error('upsertReview error', e);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}