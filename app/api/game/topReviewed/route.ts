import { NextResponse } from 'next/server';
import { getTopReviewedGame } from "@/lib/crud";
    
export async function GET() {
  try {    
    const game = await getTopReviewedGame();
    return NextResponse.json({ game });
  } catch (err) {
    console.error('Full error:', err);
    return NextResponse.json(
      { 
        message: "Server Error: " + (err as Error).message,
        stack: process.env.NODE_ENV === 'development' ? (err as Error).stack : undefined
      },
      { status: 500 }
    );
  }    
}