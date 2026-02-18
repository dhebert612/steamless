import { NextRequest, NextResponse } from "next/server";
import { getSteamFriendList } from "@/lib/steam-api";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const steamId = searchParams.get("steamId");
  if (!steamId) {
    return NextResponse.json({ error: "steamId required" }, { status: 400 });
  }

  const friends = await getSteamFriendList(steamId);
  return NextResponse.json({ friends: friends ?? [] });
}
