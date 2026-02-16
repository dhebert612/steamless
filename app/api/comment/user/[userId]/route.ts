import { NextResponse, NextRequest } from 'next/server';
import { getCommentByUserId } from '@crud';

export async function GET(request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
    const userId = Number((await params).userId);
    if (!Number.isInteger(userId)) {
        return NextResponse.json({ error: 'Invalid userId' }, { status: 400 });
    }

    let comments;
    try {
        comments = await getCommentByUserId(userId);
    } catch (e) {
        console.error('getCommentByUserId error', e);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
    return NextResponse.json({ comments: comments });
}