import { NextRequest, NextResponse } from "next/server";
import { getSteamOwnedGames } from "@/lib/steam-api";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const steamId = searchParams.get("steamId");
  if (!steamId) {
    return NextResponse.json({ error: "steamId required" }, { status: 400 });
  }

  const games = await getSteamOwnedGames(steamId);
  return NextResponse.json({ games: games ?? [] });
}
