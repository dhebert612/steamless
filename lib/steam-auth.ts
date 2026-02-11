/**
 * Steam OpenID 2.0 authentication helpers.
 * Steam uses OpenID 2.0 (not OAuth 2.0) for "Sign in through Steam".
 */

const STEAM_OPENID_URL = "https://steamcommunity.com/openid/login";
const STEAM_ID_PREFIX = "https://steamcommunity.com/openid/id/";

export interface SteamUser {
  steamid: string;
  username: string;
  avatar: string;
  profileUrl: string;
}

export function getSteamLoginUrl(returnUrl: string, realm: string): string {
  const params = new URLSearchParams({
    "openid.ns": "http://specs.openid.net/auth/2.0",
    "openid.mode": "checkid_setup",
    "openid.return_to": returnUrl,
    "openid.realm": realm,
    "openid.identity": "http://specs.openid.net/auth/2.0/identifier_select",
    "openid.claimed_id": "http://specs.openid.net/auth/2.0/identifier_select",
  });
  return `${STEAM_OPENID_URL}?${params.toString()}`;
}

export function extractSteamId(claimedId: string): string | null {
  if (!claimedId.startsWith(STEAM_ID_PREFIX)) return null;
  const steamId = claimedId.slice(STEAM_ID_PREFIX.length);
  return /^\d+$/.test(steamId) ? steamId : null;
}

export async function verifySteamCallback(
  callbackUrl: string,
  apiKey: string
): Promise<SteamUser | null> {
  const url = new URL(callbackUrl);
  const params = Object.fromEntries(url.searchParams);

  if (params["openid.mode"] !== "id_res") return null;
  if (params["openid.op_endpoint"] !== STEAM_OPENID_URL) return null;

  const steamId = extractSteamId(params["openid.claimed_id"] ?? "");
  if (!steamId) return null;

  // Verify with Steam by replaying the assertion
  const verifyParams = new URLSearchParams(params);
  verifyParams.set("openid.mode", "check_authentication");

  const verifyRes = await fetch(STEAM_OPENID_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: verifyParams.toString(),
  });
  const body = await verifyRes.text();
  if (!body.includes("is_valid:true")) return null;

  // Fetch user profile from Steam Web API
  const summaryRes = await fetch(
    `https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v0002/?key=${apiKey}&steamids=${steamId}`
  );
  const data = (await summaryRes.json()) as {
    response?: { players?: Array<{ personaname: string; avatarfull: string; profileurl: string }> };
  };
  const player = data.response?.players?.[0];
  if (!player) return null;

  return {
    steamid: steamId,
    username: player.personaname,
    avatar: player.avatarfull,
    profileUrl: player.profileurl,
  };
}
