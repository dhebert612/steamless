import { NextRequest, NextResponse } from "next/server";
import {
  getSteamFriendList,
  getSteamOwnedGame,
  type SteamFriend,
} from "@/lib/steam-api";

export interface FriendWithGame {
  steamid: string;
  personaname: string;
  avatarfull?: string;
  playtimeMinutes: number;
}

export interface FriendsWithGameResponse {
  friends: FriendWithGame[];
}

/**
 * GET /api/profile/steam/friends-with-game
 * Returns friends who own a specific game.
 * Query params: steamId (user's steam ID), appId (game app ID)
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const steamId = searchParams.get("steamId");
  const appId = searchParams.get("appId");

  if (!steamId || !appId) {
    return NextResponse.json(
      { error: "steamId and appId required" },
      { status: 400 }
    );
  }

  const appIdNum = parseInt(appId, 10);

  // Get user's friend list
  const friendList = await getSteamFriendList(steamId);
  if (!friendList || friendList.length === 0) {
    return NextResponse.json({ friends: [] });
  }

  // Check which friends own the game (batch in parallel, limit to first 50 friends for performance)
  const friendsToCheck = friendList.slice(0, 50);

  const ownershipChecks = await Promise.all(
    friendsToCheck.map(async (friend: SteamFriend) => {
      try {
        const ownership = await getSteamOwnedGame(friend.steamid, appIdNum);
        if (ownership) {
          return {
            steamid: friend.steamid,
            personaname: friend.personaname ?? friend.steamid,
            avatarfull: friend.avatarfull,
            playtimeMinutes: ownership.playtimeMinutes,
          };
        }
        return null;
      } catch {
        return null;
      }
    })
  );

  // Filter out nulls and sort by playtime (most played first)
  const friendsWithGame = ownershipChecks
    .filter((f): f is FriendWithGame => f !== null)
    .sort((a, b) => b.playtimeMinutes - a.playtimeMinutes);

  const response: FriendsWithGameResponse = {
    friends: friendsWithGame,
  };

  return NextResponse.json(response);
}
