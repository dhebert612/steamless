import { NextResponse, NextRequest } from 'next/server';
import { createComment, getComments, getUserById } from '@crud';
import { getSession } from '@/lib/session';
export async function GET() {
    const comments = await getComments();
    return NextResponse.json({ comments: comments });
}

export async function POST(request: NextRequest) {
    const url = new URL(request.url);
    const searchParams = url.searchParams;
    let currentUser;
    try{
        currentUser = await getSession();
        if(!currentUser){
            throw new Error("Please login to create comment.");
        }
    } catch (e: unknown) {
        const errorMessage = e instanceof Error ? e.message : 'An unknown error occurred';
        return NextResponse.json({ error: errorMessage }, { status: 401 });
    }
    const comment = searchParams.get('comment');
    const gameIdRaw = searchParams.get('gameId');

    if ( !gameIdRaw || comment === null || !currentUser.userId) {
        return NextResponse.json({ error: 'Missing required parameters' }, { status: 400 });
    }

    const gameId = Number(gameIdRaw);

    if (!Number.isInteger(gameId)) {
        return NextResponse.json({ error: 'gameId must be an integer' }, { status: 400 });
    }

    // Verify user exists in database
    const user = await getUserById(currentUser.userId);
    if (!user) {
        return NextResponse.json({ error: 'User not found in database' }, { status: 404 });
    }

    try {
        await createComment(comment, currentUser.userId, gameId);
        return NextResponse.json({ success: true }, { status: 201 });
    } catch (e) {
        console.error('createComment error', e);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}