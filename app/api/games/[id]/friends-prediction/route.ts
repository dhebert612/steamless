import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getFriendsPredictions } from "@/lib/friends-prediction";
import { getGameFromDb } from "@/lib/crud";

export const dynamic = "force-dynamic";

function parseDbStringList(raw: string | null | undefined): string[] {
  if (!raw?.trim()) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.map(String).filter(Boolean) : [];
  } catch {
    return raw.split(",").map((s) => s.trim()).filter(Boolean);
  }
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const appId = parseInt(id, 10);
  if (isNaN(appId)) {
    return NextResponse.json({ error: "Invalid game id" }, { status: 400 });
  }

  const session = await getSession();
  if (!session?.steamId) {
    return NextResponse.json({ error: "Not logged in" }, { status: 401 });
  }

  try {
    const dbGame = await getGameFromDb(appId);
    const genres = parseDbStringList(dbGame?.genres);
    const categories = parseDbStringList(dbGame?.categories);

    const friends = await getFriendsPredictions(
      session.steamId,
      appId,
      genres,
      categories
    );
    return NextResponse.json({ friends });
  } catch (e) {
    console.error("Friends prediction API failed:", e);
    return NextResponse.json({ error: "Failed to compute predictions" }, { status: 500 });
  }
}
