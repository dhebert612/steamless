import { NextRequest, NextResponse } from "next/server";
import { getSteamSpyPlaytime } from "@/lib/steamspy";
import { predictPlaytime } from "@/lib/playtime-prediction";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const appId = parseInt(id, 10);
  if (isNaN(appId)) {
    return NextResponse.json({ error: "Invalid game id" }, { status: 400 });
  }

  try {
    const spy = await getSteamSpyPlaytime(appId);
    if (!spy) {
      return NextResponse.json({ error: "No playtime data available" }, { status: 404 });
    }

    const prediction = predictPlaytime(spy.averageForever, spy.average2Weeks);

    return NextResponse.json(
      {
        averageForever: spy.averageForever,
        average2Weeks: spy.average2Weeks,
        medianForever: spy.medianForever,
        prediction,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=7200",
        },
      }
    );
  } catch (e) {
    console.error("Playtime stats API failed:", e);
    return NextResponse.json({ error: "Failed to fetch playtime stats" }, { status: 500 });
  }
}
