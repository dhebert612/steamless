import { NextResponse } from 'next/server';
import { createComment, getComments } from '../../../lib/crud';

export async function GET() {
    const comments = await getComments();
    return NextResponse.json({ comments: comments });
}

export async function POST() {
    
}