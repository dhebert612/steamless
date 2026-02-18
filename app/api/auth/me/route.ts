import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getUserById } from "@crud";

export async function GET() {
  const session = await getSession();
  if (!session.userId) {
    return NextResponse.json({ user: null });
  }

  // Fetch latest avatar from DB so custom blob uploads are always reflected
  const dbUser = await getUserById(session.userId);
  const avatar = dbUser?.profilePicture || session.avatar;

  return NextResponse.json({
    user: {
      userId: session.userId,
      steamId: session.steamId,
      username: session.username,
      avatar,
    },
  });
}
