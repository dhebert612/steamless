import { NextRequest, NextResponse } from "next/server";
import {
  getSteamPlayerAchievements,
  getSteamGlobalAchievementPercentages,
  getSteamFullSchemaForGame,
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

export interface GameStatsResponse {
  gameName: string;
  achievements: GameStatsAchievement[];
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

  const response: GameStatsResponse = {
    gameName: playerAchievements?.gameName ?? schema?.gameName ?? "",
    achievements,
  };

  return NextResponse.json(response);
}
