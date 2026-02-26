import { NextRequest, NextResponse } from "next/server";
import {
  getSteamPlayerAchievements,
  getSteamGlobalAchievementPercentages,
  getSteamFullSchemaForGame,
  getSteamUserStatsForGame,
  getSteamPlayerSummaries,
} from "@/lib/steam-api";

export interface FriendAchievement {
  apiname: string;
  name: string;
  description: string;
  achieved: boolean;
  unlocktime?: number;
  icon?: string;
  icongray?: string;
  globalPercent?: number;
}

export interface FriendStat {
  name: string;
  displayName: string;
  value?: number;
}

export interface FriendGameStatsResponse {
  friendSteamId: string;
  friendName: string;
  friendAvatar?: string;
  gameName: string;
  achievements: FriendAchievement[];
  stats: FriendStat[] | null;
  hasStats: boolean;
  error?: string;
}

/**
 * GET /api/profile/steam/friend-game-stats
 * Returns a friend's achievements and stats for a specific game.
 * Query params: friendSteamId, appId
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const friendSteamId = searchParams.get("friendSteamId");
  const appId = searchParams.get("appId");

  if (!friendSteamId || !appId) {
    return NextResponse.json(
      { error: "friendSteamId and appId required" },
      { status: 400 }
    );
  }

  const appIdNum = parseInt(appId, 10);

  // Fetch friend's profile info
  const [summaries] = await Promise.all([
    getSteamPlayerSummaries([friendSteamId]),
  ]);
  const friendInfo = summaries[0];

  // Fetch achievements, global percentages, and schema in parallel
  const [playerAchievements, globalPercentages, schema] = await Promise.all([
    getSteamPlayerAchievements(friendSteamId, appIdNum),
    getSteamGlobalAchievementPercentages(appIdNum),
    getSteamFullSchemaForGame(appIdNum),
  ]);

  // If we couldn't get achievements, the profile might be private
  if (!playerAchievements) {
    return NextResponse.json({
      friendSteamId,
      friendName: friendInfo?.personaname ?? friendSteamId,
      friendAvatar: friendInfo?.avatar,
      gameName: schema?.gameName ?? "",
      achievements: [],
      stats: null,
      hasStats: false,
      error: "Could not fetch friend's stats. Their profile may be private.",
    });
  }

  // Build global percentage lookup
  const globalPercentMap = new Map<string, number>();
  if (globalPercentages) {
    for (const g of globalPercentages) {
      globalPercentMap.set(g.name, g.percent);
    }
  }

  // Merge achievements with global percentages
  const achievements: FriendAchievement[] = (
    playerAchievements?.achievements ?? []
  ).map((a) => ({
    apiname: a.apiname,
    name: a.name,
    description: a.description,
    achieved: a.achieved,
    unlocktime: a.unlocktime,
    icon: a.icon,
    icongray: a.icongray,
    globalPercent: globalPercentMap.get(a.apiname),
  }));

  // Fetch user stats if game has stats
  let stats: FriendStat[] | null = null;
  const hasStats = (schema?.stats?.length ?? 0) > 0;

  if (hasStats && schema?.stats) {
    const userStats = await getSteamUserStatsForGame(friendSteamId, appIdNum);

    // Build lookup map
    const userStatMap = new Map<string, number>();
    if (userStats) {
      for (const s of userStats) {
        userStatMap.set(s.name, s.value);
      }
    }

    // Merge schema with user values
    stats = schema.stats.map((s) => ({
      name: s.name,
      displayName: s.displayName,
      value: userStatMap.get(s.name),
    }));
  }

  const response: FriendGameStatsResponse = {
    friendSteamId,
    friendName: friendInfo?.personaname ?? friendSteamId,
    friendAvatar: friendInfo?.avatar,
    gameName: playerAchievements?.gameName ?? schema?.gameName ?? "",
    achievements,
    stats,
    hasStats,
  };

  return NextResponse.json(response);
}
