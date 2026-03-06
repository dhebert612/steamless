import { NextResponse, NextRequest } from 'next/server';
import { updateReview, deleteReviewById } from '@crud';
import { getSession } from '@/lib/session';

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const id = Number((await params).id);
    const url = new URL(request.url);
    const reviewRaw = url.searchParams.get('review');

    let currentUser;
    try {
        currentUser = await getSession();
        if (!currentUser) {
            throw new Error('Please login to update review.');
        }
    } catch (e: unknown) {
        const errorMessage = e instanceof Error ? e.message : 'An unknown error occurred';
        return NextResponse.json({ error: errorMessage }, { status: 401 });
    }

    if (!reviewRaw) {
        return NextResponse.json({ error: 'Missing required parameters' }, { status: 400 });
    }

    const userId = currentUser.userId;
    if (!userId) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

    const review = reviewRaw === '1';

    try {
        const userId = currentUser.userId;
        if (!userId) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
        await updateReview(review, userId, id);
        return NextResponse.json({ success: true, message: 'Review updated' }, { status: 200 });
    } catch (e) {
        console.error('updateReview error', e);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const id = Number((await params).id);
    let currentUser;
    try {
        currentUser = await getSession();
        if (!currentUser) {
            throw new Error('Please login to delete review.');
        }
    } catch (e: unknown) {
        const errorMessage = e instanceof Error ? e.message : 'An unknown error occurred';
        return NextResponse.json({ error: errorMessage }, { status: 401 });
    }

    try {
        const userId = currentUser.userId;
        if (!userId) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
        const deleted = await deleteReviewById(id, userId);
        if (deleted) {
            return NextResponse.json({ success: true, message: 'Review deleted' }, { status: 200 });
        }
        return NextResponse.json({ success: false, message: 'No review found or not authorized' }, { status: 404 });
    } catch (e) {
        console.error('deleteReviewById error', e);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}