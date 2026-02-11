import { NextResponse } from 'next/server';
<<<<<<< HEAD
import { createComment, getComments } from '../../../lib/crud';

export async function GET() {
    const comments = await getComments();
    return NextResponse.json({ comments: comments });
}

export async function POST() {
    
=======

export async function GET() {
    
  return NextResponse.json({ message: 'Hello from Steamless API' });
}

export async function POST() {

>>>>>>> e6eaa37 (initial commit)
}