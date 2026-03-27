import { NextRequest, NextResponse } from "next/server";
import { getUserIdsBySteamIds } from "@crud";

/**
 * GET /api/users/by-steam-ids?ids=steamId1,steamId2,...
 * Returns { [steamId]: userId } for any steam IDs that have a Steamless account.
 */
export async function GET(request: NextRequest) {
  const idsParam = request.nextUrl.searchParams.get("ids");
  if (!idsParam) {
    return NextResponse.json({});
  }

  const steamIds = idsParam.split(",").filter(Boolean);
  const map = await getUserIdsBySteamIds(steamIds);
  const result: Record<string, number> = {};
  map.forEach((userId, steamId) => {
    result[steamId] = userId;
  });

  return NextResponse.json(result);
}
