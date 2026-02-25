import { NextRequest, NextResponse } from "next/server";
import {
  getSteamPlayerAchievements,
  getSteamGlobalAchievementPercentages,
  getSteamFullSchemaForGame,
  getSteamUserStatsForGame,
  getSteamGlobalStatsForGame,
} from "@/lib/steam-api";

export interface GameStatsAchievement {
  apiname: string;
  name: string;
  description: string;
  achieved: boolean;
  unlocktime?: number;
  icon?: string;
  icongray?: string;
  globalPercent?: number;
}

export interface GameStatsStat {
  name: string;
  displayName: string;
  userValue?: number;
  globalTotal?: number;
}

export interface GameStatsResponse {
  gameName: string;
  achievements: GameStatsAchievement[];
  stats: GameStatsStat[] | null;
  hasStats: boolean;
}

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

  // Phase 1: Fetch achievements, global percentages, and schema in parallel
  const [playerAchievements, globalPercentages, schema] = await Promise.all([
    getSteamPlayerAchievements(steamId, appIdNum),
    getSteamGlobalAchievementPercentages(appIdNum),
    getSteamFullSchemaForGame(appIdNum),
  ]);

  // Build global percentage lookup
  const globalPercentMap = new Map<string, number>();
  if (globalPercentages) {
    for (const g of globalPercentages) {
      globalPercentMap.set(g.name, g.percent);
    }
  }

  // Merge achievements with global percentages
  const achievements: GameStatsAchievement[] = (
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

  // Phase 2: If game has stats, fetch user stats and global stats
  let stats: GameStatsStat[] | null = null;
  const hasStats = (schema?.stats?.length ?? 0) > 0;

  if (hasStats && schema?.stats) {
    const statNames = schema.stats.map((s) => s.name);

    // Fetch user stats and global stats in parallel
    const [userStats, globalStats] = await Promise.all([
      getSteamUserStatsForGame(steamId, appIdNum),
      getSteamGlobalStatsForGame(appIdNum, statNames),
    ]);

    // Build lookup maps
    const userStatMap = new Map<string, number>();
    if (userStats) {
      for (const s of userStats) {
        userStatMap.set(s.name, s.value);
      }
    }

    const globalStatMap = new Map<string, number>();
    if (globalStats) {
      for (const s of globalStats) {
        globalStatMap.set(s.name, s.total);
      }
    }

    // Merge schema with user and global values
    stats = schema.stats.map((s) => ({
      name: s.name,
      displayName: s.displayName,
      userValue: userStatMap.get(s.name),
      globalTotal: globalStatMap.get(s.name),
    }));
  }

  const response: GameStatsResponse = {
    gameName: playerAchievements?.gameName ?? schema?.gameName ?? "",
    achievements,
    stats,
    hasStats,
  };

  return NextResponse.json(response);
}
