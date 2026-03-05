import { NextResponse, NextRequest } from "next/server";
import { getSession } from "@/lib/session";
import { getFeed } from "@crud";
import { getSteamFriendList } from "@/lib/steam-api";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session.userId || !session.steamId) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const total = Math.min(50, Math.max(1, Number(searchParams.get("total")) || 12));

  // Get Steam friends and resolve to local user IDs
  const friends = await getSteamFriendList(session.steamId);
  if (!friends || friends.length === 0) {
    return NextResponse.json({ items: [], hasMore: false });
  }

  const friendSteamIds = friends.map((f) => f.steamid);

  const localUsers = await prisma.user.findMany({
    where: { steamId: { in: friendSteamIds } },
    select: { id: true },
  });

  const friendIds = localUsers.map((u) => u.id);

  if (friendIds.length === 0) {
    return NextResponse.json({ items: [], hasMore: false });
  }

  const result = await getFeed(friendIds, page, total);
  return NextResponse.json(result);
}
