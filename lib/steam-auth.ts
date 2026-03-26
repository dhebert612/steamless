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

/**
 * Why sign-in was rejected after OpenID verified (see verifySteamCallback).
 * `invalid_openid` covers failed assertion, bad params, or missing summary.
 */
export type SteamCallbackFailureReason =
  | "invalid_openid"
  | "no_player_summary"
  | "profile_not_public"
  | "game_details_not_public";

export type VerifySteamCallbackResult =
  | { ok: true; user: SteamUser }
  | { ok: false; reason: SteamCallbackFailureReason };

/** Steam GetPlayerSummaries: 1 = Private, 2 = Friends-only, 3 = Public (Community + required APIs). */
const STEAM_COMMUNITY_VISIBILITY_PUBLIC = 3;

/**
 * True when GetOwnedGames indicates the library is visible to our Web API key (public game details).
 * Private libraries typically return an empty `response` object; public accounts include `game_count`
 * and/or a `games` array (possibly empty if they own no titles).
 */
function steamGameListVisible(ownedPayload: unknown): boolean {
  const r = (ownedPayload as { response?: { game_count?: number; games?: unknown } })?.response;
  if (!r || typeof r !== "object") return false;
  if (typeof r.game_count === "number") return true;
  return Array.isArray(r.games);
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
): Promise<VerifySteamCallbackResult> {
  const url = new URL(callbackUrl);
  const params = Object.fromEntries(url.searchParams);

  if (params["openid.mode"] !== "id_res") return { ok: false, reason: "invalid_openid" };
  if (params["openid.op_endpoint"] !== STEAM_OPENID_URL) {
    return { ok: false, reason: "invalid_openid" };
  }

  const steamId = extractSteamId(params["openid.claimed_id"] ?? "");
  if (!steamId) return { ok: false, reason: "invalid_openid" };

  // Verify with Steam by replaying the assertion
  const verifyParams = new URLSearchParams(params);
  verifyParams.set("openid.mode", "check_authentication");

  const verifyRes = await fetch(STEAM_OPENID_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: verifyParams.toString(),
  });
  const body = await verifyRes.text();
  if (!body.includes("is_valid:true")) return { ok: false, reason: "invalid_openid" };

  // Fetch user profile from Steam Web API
  const summaryRes = await fetch(
    `https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v0002/?key=${apiKey}&steamids=${steamId}`
  );
  const data = (await summaryRes.json()) as {
    response?: {
      players?: Array<{
        personaname: string;
        avatarfull: string;
        profileurl: string;
        communityvisibilitystate?: number;
      }>;
    };
  };
  const player = data.response?.players?.[0];
  if (!player) return { ok: false, reason: "no_player_summary" };

  if (player.communityvisibilitystate !== STEAM_COMMUNITY_VISIBILITY_PUBLIC) {
    return { ok: false, reason: "profile_not_public" };
  }

  const ownedRes = await fetch(
    `https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?key=${apiKey}&steamid=${steamId}&include_appinfo=0&include_played_free_games=1`
  );
  let ownedJson: unknown;
  try {
    ownedJson = await ownedRes.json();
  } catch {
    return { ok: false, reason: "game_details_not_public" };
  }
  if (!steamGameListVisible(ownedJson)) {
    return { ok: false, reason: "game_details_not_public" };
  }

  return {
    ok: true,
    user: {
      steamid: steamId,
      username: player.personaname,
      avatar: player.avatarfull,
      profileUrl: player.profileurl,
    },
  };
}
