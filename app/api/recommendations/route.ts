import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getRecommendations } from "@/lib/recommender";
import { prisma } from "@/lib/prisma";

/**
 * GET /api/recommendations — Get personalized game recommendations.
 * Returns recommendations + metadata about which signals were available.
 *
 * Signal detection is done inside getRecommendations to avoid duplicate
 * DB queries — user-specific data (quiz, reviews, reactions) is always
 * fetched fresh so changes are reflected immediately.
 */
export async function GET() {
  try {
    const session = await getSession();
    if (!session.userId) {
      return NextResponse.json({ error: "Please login to get recommendations" }, { status: 401 });
    }

    const { recommendations, signals } = await getRecommendations({
      userId: session.userId,
      steamId: session.steamId,
    });

    if (recommendations.length > 0) {
      const appIds = recommendations.slice(0, 10).map((r) => String(r.gameId));
      await prisma.user.update({
        where: { id: session.userId },
        data: { recommendedGames: JSON.stringify(appIds) },
      });
    }

    return NextResponse.json(
      { recommendations, signals },
      {
        status: 200,
        headers: { "Cache-Control": "private, no-cache" },
      }
    );
  } catch (e) {
    console.error("GET /api/recommendations error", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
