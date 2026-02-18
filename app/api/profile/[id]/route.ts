import { NextRequest, NextResponse } from "next/server";
import { getUserById, getCommentByUserId, getReviewByUserId } from "@crud";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const userId = parseInt(id, 10);
  if (isNaN(userId)) {
    return NextResponse.json({ error: "Invalid user ID" }, { status: 400 });
  }

  const user = await getUserById(userId);
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const [comments, reviews] = await Promise.all([
    getCommentByUserId(userId),
    getReviewByUserId(userId),
  ]);

  return NextResponse.json({
    user: {
      id: user.id,
      username: user.username,
      steamId: user.steamId,
      profilePicture: user.profilePicture,
      bio: user.bio,
    },
    stats: {
      commentCount: comments.length,
      reviewCount: reviews.length,
    },
    comments,
    reviews,
  });
}
