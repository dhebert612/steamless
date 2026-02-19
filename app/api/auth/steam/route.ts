import { NextRequest, NextResponse } from "next/server";
import { getSteamLoginUrl } from "@/lib/steam-auth";
import { getBaseUrl } from "@/lib/url-utils";

export async function GET(request: NextRequest) {
  const steamApiKey = process.env.STEAM_API_KEY;
  if (!steamApiKey) {
    return NextResponse.json(
      { error: "Steam API key not configured" },
      { status: 500 }
    );
  }

  const baseUrl = getBaseUrl(request);
  const returnUrl = `${baseUrl}/api/auth/steam/callback`;
  const realm = baseUrl;

  const loginUrl = getSteamLoginUrl(returnUrl, realm);
  return NextResponse.redirect(loginUrl);
}
