import { NextRequest, NextResponse } from "next/server";
import { getSteamPlayerAchievements } from "@/lib/steam-api";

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

  const result = await getSteamPlayerAchievements(steamId, parseInt(appId, 10));
  return NextResponse.json({ result });
}
