import { NextResponse, NextRequest } from 'next/server';
import { deleteComment, getCommentById } from '@crud';
import { getSession } from '@/lib/session';
import { error } from 'console';

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const commentId = Number((await params).id);
    if (!Number.isInteger(commentId)) {
        return NextResponse.json({ error: 'Invalid commentId' }, { status: 400 });
    }

    try{
        const currentUser = await getSession();
        const comment = await getCommentById(commentId);
        if (currentUser.userId !== comment?.UserId) {
            throw new Error;
        }
    } catch (e) {
        return NextResponse.json({ error: 'Not authorized' }, { status: 401 });
    }

    try {
        await deleteComment(commentId);
    } catch (e) {
        console.error('deleteComment error', e);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
    return NextResponse.json({ status: 200 });
}