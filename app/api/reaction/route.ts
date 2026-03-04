import { NextResponse, NextRequest } from 'next/server';
import { getSession } from '@/lib/session';
import {
  addReaction,
  removeReaction,
  getReactionsForComment,
  getReactionsForGame,
  getReactionsForProfile
} from '@crud';
import { EmojiType, EMOJI_LIST } from '@/lib/emojiConfig';

function isValidEmoji(emoji: string): emoji is EmojiType {
  return EMOJI_LIST.includes(emoji as EmojiType);
}

// GET: Fetch reactions for a target (comment, game, or profile)
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const commentId = url.searchParams.get('commentId');
  const gameId = url.searchParams.get('gameId');
  const profileUserId = url.searchParams.get('profileUserId');

  let currentUserId: number | undefined;
  try {
    const session = await getSession();
    currentUserId = session.userId;
  } catch {
    // Not logged in, continue without user context
  }

  try {
    if (commentId) {
      const reactions = await getReactionsForComment(parseInt(commentId, 10), currentUserId);
      return NextResponse.json({ reactions });
    }
    if (gameId) {
      const reactions = await getReactionsForGame(parseInt(gameId, 10), currentUserId);
      return NextResponse.json({ reactions });
    }
    if (profileUserId) {
      const reactions = await getReactionsForProfile(parseInt(profileUserId, 10), currentUserId);
      return NextResponse.json({ reactions });
    }

    return NextResponse.json({ error: 'Missing target parameter (commentId, gameId, or profileUserId)' }, { status: 400 });
  } catch (e) {
    console.error('getReactions error', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST: Add a reaction
export async function POST(request: NextRequest) {
  let session;
  try {
    session = await getSession();
    if (!session.userId) {
      return NextResponse.json({ error: 'Please login to react' }, { status: 401 });
    }
  } catch {
    return NextResponse.json({ error: 'Please login to react' }, { status: 401 });
  }

  const url = new URL(request.url);
  const emoji = url.searchParams.get('emoji');
  const commentId = url.searchParams.get('commentId');
  const gameId = url.searchParams.get('gameId');
  const profileUserId = url.searchParams.get('profileUserId');

  if (!emoji || !isValidEmoji(emoji)) {
    return NextResponse.json({ error: 'Invalid emoji. Valid options: thumbsUp, heart, fire, laugh, sad' }, { status: 400 });
  }

  if (!commentId && !gameId && !profileUserId) {
    return NextResponse.json({ error: 'Missing target parameter (commentId, gameId, or profileUserId)' }, { status: 400 });
  }

  try {
    const result = await addReaction(session.userId, emoji, {
      commentId: commentId ? parseInt(commentId, 10) : undefined,
      gameId: gameId ? parseInt(gameId, 10) : undefined,
      profileUserId: profileUserId ? parseInt(profileUserId, 10) : undefined,
    });

    if (!result) {
      return NextResponse.json({ error: 'You have already reacted with this emoji' }, { status: 409 });
    }

    return NextResponse.json({ success: true, reactionId: result.id }, { status: 201 });
  } catch (e) {
    console.error('addReaction error', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// DELETE: Remove a reaction
export async function DELETE(request: NextRequest) {
  let session;
  try {
    session = await getSession();
    if (!session.userId) {
      return NextResponse.json({ error: 'Please login to remove reaction' }, { status: 401 });
    }
  } catch {
    return NextResponse.json({ error: 'Please login to remove reaction' }, { status: 401 });
  }

  const url = new URL(request.url);
  const emoji = url.searchParams.get('emoji');
  const commentId = url.searchParams.get('commentId');
  const gameId = url.searchParams.get('gameId');
  const profileUserId = url.searchParams.get('profileUserId');

  if (!emoji || !isValidEmoji(emoji)) {
    return NextResponse.json({ error: 'Invalid emoji' }, { status: 400 });
  }

  if (!commentId && !gameId && !profileUserId) {
    return NextResponse.json({ error: 'Missing target parameter' }, { status: 400 });
  }

  try {
    const success = await removeReaction(session.userId, emoji, {
      commentId: commentId ? parseInt(commentId, 10) : undefined,
      gameId: gameId ? parseInt(gameId, 10) : undefined,
      profileUserId: profileUserId ? parseInt(profileUserId, 10) : undefined,
    });

    if (success) {
      return NextResponse.json({ success: true });
    }
    return NextResponse.json({ error: 'Failed to remove reaction' }, { status: 500 });
  } catch (e) {
    console.error('removeReaction error', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
