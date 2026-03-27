import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json(
    { status: "ok", uptime: process.uptime() },
    {
      headers: {
        "Cache-Control": "max-age=300",
      },
    }
  );
}