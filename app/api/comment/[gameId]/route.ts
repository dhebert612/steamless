import { NextResponse, NextRequest } from 'next/server';
import { getCommentByGameId  } from '../../../../lib/crud';

export async function GET(request: NextRequest, { params }: { params: { gameId: number } }) {
    const { gameId } = params;
    let comments;
    try{
        comments = await getCommentByGameId(gameId);
    } catch (e) {
        console.error('getCommentByGameId error', e);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
    return NextResponse.json({ comments: comments });
}