import { NextRequest, NextResponse } from "next/server";
import { verifySteamCallback } from "@/lib/steam-auth";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { getBaseUrl } from "@/lib/url-utils";

export async function GET(request: NextRequest) {
  const baseUrl = getBaseUrl(request);
  const steamApiKey = process.env.STEAM_API_KEY;
  if (!steamApiKey) {
    return NextResponse.redirect(new URL("/?error=config", baseUrl));
  }

  const url = new URL(request.url);
  const callbackUrl = `${baseUrl}${url.pathname}${url.search}`;

  const authResult = await verifySteamCallback(callbackUrl, steamApiKey);
  if (!authResult.ok) {
    const errorParam =
      authResult.reason === "profile_not_public"
        ? "steam_profile_private"
        : authResult.reason === "game_details_not_public"
          ? "steam_library_private"
          : "auth_failed";
    return NextResponse.redirect(new URL(`/?error=${errorParam}`, baseUrl));
  }
  const steamUser = authResult.user;

  // Find or create user (findFirst since steamId uses a filtered unique index, not @unique in schema)
  let user = await prisma.user.findFirst({
    where: { steamId: steamUser.steamid },
  });

  if (!user) {
    const baseUsername = steamUser.username.replace(/[^a-zA-Z0-9_]/g, "_").slice(0, 50);
    let username = baseUsername;
    let suffix = 0;
    while (await prisma.user.findUnique({ where: { username } })) {
      suffix++;
      username = `${baseUsername}_${suffix}`;
    }

    user = await prisma.user.create({
      data: {
        username,
        steamId: steamUser.steamid,
        profilePicture: steamUser.avatar,
      },
    });
  } else {
    // Only update profilePicture with Steam avatar if the user hasn't uploaded a custom one.
    // Custom uploads are stored in blob storage (contain "/avatars/" in the URL).
    const hasCustomAvatar = user.profilePicture && user.profilePicture.includes("/avatars/");
    if (!hasCustomAvatar && steamUser.avatar && steamUser.avatar !== user.profilePicture) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: { profilePicture: steamUser.avatar },
      });
    }
  }

  const session = await getSession();
  session.userId = user.id;
  session.steamId = steamUser.steamid;
  session.username = steamUser.username;
  // Use the DB profilePicture (preserves custom blob uploads), fall back to Steam avatar
  session.avatar = user.profilePicture || steamUser.avatar;
  await session.save();

  return NextResponse.redirect(new URL("/", baseUrl));
}
