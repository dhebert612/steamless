import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getFriendsPlayingGame } from "@/lib/game-data";
import { getSteamOwnedGames } from "@/lib/steam-api";
import { getGameFromDb } from "@/lib/crud";

export const dynamic = "force-dynamic";

export interface FriendsPlaytimeEntry {
  label: string;
  playtimeMinutes: number;
  isYou?: boolean;
}

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session?.steamId) {
    return NextResponse.json(
      { error: "Sign in with Steam to view this chart" },
      { status: 401 }
    );
  }

  const gameIdParam = request.nextUrl.searchParams.get("gameId");
  let gameId: number | undefined;
  if (gameIdParam) {
    gameId = parseInt(gameIdParam, 10);
    if (!Number.isFinite(gameId)) {
      return NextResponse.json({ error: "Invalid gameId" }, { status: 400 });
    }
  }

  try {
    if (!gameId) {
      const owned = await getSteamOwnedGames(session.steamId);
      if (!owned || owned.length === 0) {
        return NextResponse.json(
          { entries: [], gameId: null, gameName: null },
          { headers: { "Cache-Control": "private, max-age=300" } }
        );
      }
      const top = owned
        .filter((g) => g.playtime_forever > 0)
        .sort((a, b) => b.playtime_forever - a.playtime_forever)[0];
      if (!top) {
        return NextResponse.json(
          { entries: [], gameId: null, gameName: null },
          { headers: { "Cache-Control": "private, max-age=300" } }
        );
      }
      gameId = top.appid;
    }

    const friends = await getFriendsPlayingGame(session.steamId, gameId);
    const yourOwned = await getSteamOwnedGames(session.steamId);
    const yourGame = yourOwned?.find((g) => g.appid === gameId);
    const yourPlaytime = yourGame?.playtime_forever ?? 0;

    const entries: FriendsPlaytimeEntry[] = [
      { label: "You", playtimeMinutes: yourPlaytime, isYou: true },
      ...friends.map((f) => ({
        label: f.personaName,
        playtimeMinutes: f.playtimeMinutes ?? 0,
        isYou: false as const,
      })),
    ].filter((e) => e.playtimeMinutes > 0);

    entries.sort((a, b) => b.playtimeMinutes - a.playtimeMinutes);

    let gameName =
      yourOwned?.find((g) => g.appid === gameId)?.name ?? null;
    if (!gameName && gameId) {
      const dbGame = await getGameFromDb(gameId);
      gameName = dbGame?.name ?? null;
    }

    return NextResponse.json(
      { entries, gameId, gameName },
      {
        headers: {
          "Cache-Control": "private, max-age=300, stale-while-revalidate=600",
        },
      }
    );
  } catch (e) {
    console.error("Friends playtime API failed:", e);
    return NextResponse.json(
      { error: "Failed to fetch friends playtime" },
      { status: 500 }
    );
  }
}
