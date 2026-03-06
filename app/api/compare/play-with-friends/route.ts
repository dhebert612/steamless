import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getSteamOwnedGames, getSteamFriendList } from "@/lib/steam-api";

export const dynamic = "force-dynamic";

const MAX_FRIENDS_TO_CHECK = 50;

export interface PlayWithFriendsEntry {
  appId: number;
  name: string;
  friendCount: number;
}

export async function GET() {
  const session = await getSession();
  if (!session?.steamId) {
    return NextResponse.json(
      { error: "Sign in with Steam to view this chart" },
      { status: 401 }
    );
  }

  try {
    const [owned, friends] = await Promise.all([
      getSteamOwnedGames(session.steamId),
      getSteamFriendList(session.steamId),
    ]);

    if (!owned || owned.length === 0) {
      return NextResponse.json([], {
        headers: { "Cache-Control": "private, max-age=300" },
      });
    }

    const friendIds = friends?.map((f) => f.steamid) ?? [];
    if (friendIds.length === 0) {
      return NextResponse.json([], {
        headers: { "Cache-Control": "private, max-age=300" },
      });
    }

    const toCheck = friendIds.slice(0, MAX_FRIENDS_TO_CHECK);
    const friendLibraries = await Promise.all(
      toCheck.map((fid) => getSteamOwnedGames(fid))
    );

    const appIdToFriendCount = new Map<number, number>();
    const userAppIds = new Set(owned.map((g) => g.appid));

    for (const lib of friendLibraries) {
      if (!lib) continue;
      for (const g of lib) {
        if (userAppIds.has(g.appid)) {
          appIdToFriendCount.set(g.appid, (appIdToFriendCount.get(g.appid) ?? 0) + 1);
        }
      }
    }

    const ownedWithFriends = owned
      .filter((g) => (appIdToFriendCount.get(g.appid) ?? 0) > 0)
      .map((g) => ({
        appId: g.appid,
        name: g.name,
        friendCount: appIdToFriendCount.get(g.appid) ?? 0,
      }))
      .sort((a, b) => b.friendCount - a.friendCount)
      .slice(0, 15);

    const result: PlayWithFriendsEntry[] = ownedWithFriends.map((e) => ({
      appId: e.appId,
      name: e.name,
      friendCount: e.friendCount,
    }));

    return NextResponse.json(result, {
      headers: {
        "Cache-Control": "private, max-age=300, stale-while-revalidate=600",
      },
    });
  } catch (e) {
    console.error("Play with friends API failed:", e);
    return NextResponse.json(
      { error: "Failed to fetch data" },
      { status: 500 }
    );
  }
}
