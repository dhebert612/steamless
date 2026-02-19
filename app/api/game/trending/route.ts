import { NextResponse } from "next/server";
import { getAllTrendingData } from "@crud";

export async function GET() {
  try {
    const trendingData = await getAllTrendingData();
    return NextResponse.json(trendingData);
  } catch (error) {
    console.error("Failed to fetch trending data:", error);
    return NextResponse.json(
      { error: "Failed to fetch trending data" },
      { status: 500 }
    );
  }
}
