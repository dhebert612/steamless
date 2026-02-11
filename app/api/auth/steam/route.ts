import { NextRequest, NextResponse } from "next/server";
import { getSteamLoginUrl } from "@/lib/steam-auth";

export async function GET(request: NextRequest) {
  const steamApiKey = process.env.STEAM_API_KEY;
  if (!steamApiKey) {
    return NextResponse.json(
      { error: "Steam API key not configured" },
      { status: 500 }
    );
  }

  const url = new URL(request.url);
  const baseUrl = url.origin;
  const returnUrl = `${baseUrl}/api/auth/steam/callback`;
  const realm = baseUrl;

  const loginUrl = getSteamLoginUrl(returnUrl, realm);
  return NextResponse.redirect(loginUrl);
}
