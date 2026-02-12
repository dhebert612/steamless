<<<<<<< HEAD
import { NextResponse, NextRequest } from 'next/server';
=======
import { NextResponse } from 'next/server';
>>>>>>> 760a17149b2b4a5e256641a706ab3696b544cb8a
import { createComment, getComments } from '../../../lib/crud';

export async function GET() {
    const comments = await getComments();
    return NextResponse.json({ comments: comments });
}

<<<<<<< HEAD
export async function POST(request: NextRequest) {
    const url = new URL(request.url);
    const searchParams = url.searchParams;

    const userIdRaw = searchParams.get('userId');
    const comment = searchParams.get('comment');
    const gameIdRaw = searchParams.get('gameId');

    if (!userIdRaw || !gameIdRaw || comment === null) {
        return NextResponse.json({ error: 'Missing required parameters' }, { status: 400 });
    }

    const userId = Number(userIdRaw);
    const gameId = Number(gameIdRaw);

    if (!Number.isInteger(userId) || !Number.isInteger(gameId)) {
        return NextResponse.json({ error: 'userId and gameId must be integers' }, { status: 400 });
    }

    try {
        await createComment(comment, userId, gameId);
        return NextResponse.json({ success: true }, { status: 201 });
    } catch (e) {
        console.error('createComment error', e);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
=======
export async function POST() {
    
>>>>>>> 760a17149b2b4a5e256641a706ab3696b544cb8a
}