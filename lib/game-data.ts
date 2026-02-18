import type { GameDetails, GameBundle, PlayerProgress, SimilarGame, FriendPlayingGame } from "./game-types";
import { getSteamPlayerCount, getSteamPrice, getSteamPackageIds, getSteamPackageDetails, getSteamBundlesFromPage, getSteamPlayerAchievements, getSteamFriendList, getSteamOwnedGame, getSteamPlayerSummaries } from "./steam-api";
import { isValidCurrency, DEFAULT_CURRENCY, formatPriceByCc } from "./currency";
import { getGameFromDb, getSimilarGamesFromDb } from "./crud";

/** Steam CDN URL for game header image (landscape, ~460×215). */
export function getSteamHeaderImageUrl(appId: number): string {
  return `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/header.jpg`;
}

/** Steam CDN URL for Library Hero (3840×1240), used as page background. */
export function getSteamLibraryHeroUrl(appId: number): string {
  return `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/library_hero.jpg`;
}

/** Parse stored string (JSON array or comma-separated) into string[]. */
function parseStringArray(value: string): string[] {
  const trimmed = value?.trim();
  if (!trimmed) return [];
  try {
    const parsed = JSON.parse(trimmed) as unknown;
    return Array.isArray(parsed) ? parsed.map(String) : [trimmed];
  } catch {
    return trimmed.split(",").map((s) => s.trim()).filter(Boolean);
  }
}

/**
 * Fetches game from Azure DB and enriches with live Steam price and player count.
 * @param id Steam App ID (Game.id)
 * @param currency Currency/region code from cookie (e.g. 'us', 'ca')
 */
export async function getGame(
  id: number,
  currency?: string
): Promise<GameDetails | null> {
  const dbGame = await getGameFromDb(id);
  if (!dbGame) return null;

  // Normalize: "uk" -> "gb", "eu" -> "de" (Steam uses gb for UK, de for EUR)
  const normalized =
    currency === "uk" ? "gb" : currency === "eu" ? "de" : currency;
  const cc = normalized && isValidCurrency(normalized) ? normalized : DEFAULT_CURRENCY;

  const [activePlayerCount, steamPrice] = await Promise.all([
    getSteamPlayerCount(id),
    getSteamPrice(id, cc),
  ]);

  const positiveReviews = dbGame.reviewGame.filter((r: { review: boolean }) => r.review).length;
  const totalReviews = dbGame.reviewGame.length;
  const reviewEnjoyment =
    totalReviews > 0 ? Math.round((positiveReviews / totalReviews) * 1000) / 10 : undefined;

  const releaseDateStr =
    dbGame.releaseDate instanceof Date
      ? dbGame.releaseDate.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : String(dbGame.releaseDate);

  const priceNum = Number(dbGame.price);

  return {
    id: dbGame.id,
    name: dbGame.name,
    releaseDate: releaseDateStr,
    price: steamPrice?.price ?? priceNum,
    priceFormatted: steamPrice?.priceFormatted,
    discountPercent: steamPrice?.discountPercent,
    initialFormatted: steamPrice?.initialFormatted,
    desc: dbGame.description ?? "",
    developers: parseStringArray(dbGame.developers),
    publisher: dbGame.publisher,
    categories: parseStringArray(dbGame.categories),
    genres: parseStringArray(dbGame.genres),
    linux: dbGame.linux,
    image: getSteamHeaderImageUrl(id),
    libraryHeroImage: getSteamLibraryHeroUrl(id),
    reviewEnjoyment,
    reviewCount: totalReviews > 0 ? totalReviews : undefined,
    activePlayerCount: activePlayerCount ?? undefined,
  };
}

/** Overly broad genres that cause irrelevant matches (e.g. Strategy matches Dota 2 with Bloons TD 6) */
const BROAD_GENRES = new Set([
  "strategy",
  "action",
  "adventure",
  "indie",
  "casual",
  "rpg",
  "free to play",
]);

/**
  * Fetches similar games by genre, category (features), developer, and publisher from DB.
  * Uses specific genres when available; falls back to all genres if none are specific.
  * Deduplicates by name so variants (e.g. main game + DLC) don't appear twice.
*/
export async function getSimilarGames(
  excludeId: number,
  genres: string[],
  categories: string[],
  publisher?: string,
  developers?: string[],
  limit = 8
): Promise<SimilarGame[]> {
  const specificGenres = genres.filter(
    (g) => g?.trim() && !BROAD_GENRES.has(g.trim().toLowerCase())
  );  
  const genresToUse = specificGenres.length > 0 ? specificGenres : genres.filter((g) => g?.trim());
  const devs = developers ?? [];
  const cats = categories.filter((c) => c?.trim());
   const dbGames = await getSimilarGamesFromDb(
    excludeId,
    genresToUse,
    cats,
    publisher,
    devs.length > 0 ? devs : undefined,
    limit * 4
  );
  const seen = new Set<string>();
  const result: SimilarGame[] = [];
  for (const g of dbGames) {
    const key = g.name.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({
      id: g.id,
      name: g.name,
      image: getSteamHeaderImageUrl(g.id),
    });
    if (result.length >= limit) break;
  }
  return result;
}

/**
 * Fetches bundles that include this game from Steam.
 * Uses appdetails packages first; falls back to scraping the app page for
 * "Complete your collection" bundles (e.g. Bloons TD 6) not in the API.
 */
export async function getBundlesForGame(
  appId: number,
  currency?: string,
  limit = 5
): Promise<GameBundle[]> {
  const normalized =
    currency === "uk" ? "gb" : currency === "eu" ? "de" : currency;
  const cc = normalized && isValidCurrency(normalized) ? normalized : DEFAULT_CURRENCY;

  const packageIds = await getSteamPackageIds(appId, cc);
  const details = await Promise.all(
    packageIds.slice(0, limit * 5).map((id) => getSteamPackageDetails(id, cc))
  );

  const bundles: GameBundle[] = [];
  for (const d of details) {
    if (!d || d.apps.length < 2) continue;
    if (!d.apps.some((a) => a.id === appId)) continue;
    bundles.push({
      packageId: d.packageId,
      name: d.name,
      headerImage: d.headerImage,
      apps: d.apps,
      price: d.price,
      priceFormatted: d.priceFormatted,
      initialFormatted: d.initialFormatted,
      discountPercent: d.discountPercent,
      saveText: d.saveText,
    });
    if (bundles.length >= limit) return bundles;
  }

  // Fallback: "Complete your collection" bundles from app page (not in appdetails)
  if (bundles.length === 0) {
    const pageBundles = await getSteamBundlesFromPage(appId, cc);
    for (const pb of pageBundles.slice(0, limit)) {
      const apps =
        pb.appIds.length > 0
          ? pb.appIds.map((id) => ({ id, name: "" }))
          : [{ id: appId, name: "" }];
      bundles.push({
        packageId: pb.bundleId,
        name: pb.name,
        headerImage: `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/header.jpg`,
        apps,
        price: pb.price,
        priceFormatted: pb.priceFormatted || (pb.price > 0 ? formatPriceByCc(pb.price, cc) : ""),
        initialFormatted: pb.initialFormatted,
        discountPercent: pb.discountPercent,
        storeUrl: pb.storeUrl,
        saveText:
          pb.appIds.length > 1
            ? `Includes ${pb.appIds.length} items`
            : undefined,
      });
    }
  }
  return bundles;
}

/**
 * Fetches the logged-in user's achievement progress for a game.
 * Returns null if user not logged in, Steam API fails, or game has no achievements.
 */
export async function getPlayerProgress(
  steamId: string | undefined,
  appId: number
): Promise<PlayerProgress | null> {
  if (!steamId) return null;

  const result = await getSteamPlayerAchievements(steamId, appId);
  if (!result || result.achievements.length === 0) return null;

  const unlockedCount = result.achievements.filter((a) => a.achieved).length;

  return {
    totalAchievements: result.achievements.length,
    unlockedCount,
    achievements: result.achievements.map((a) => ({
      apiname: a.apiname,
      name: a.name,
      description: a.description,
      achieved: a.achieved,
      unlocktime: a.unlocktime,
      icon: a.icon,
      icongray: a.icongray,
    })),
  };
}


const FRIENDS_PLAYING_LIMIT = 25;

/**
 * Fetches the logged-in user's playtime for a game.
 * Returns null if not logged in, doesn't own the game, or API fails.
 */
export async function getOwnPlaytime(
  steamId: string | undefined,
  appId: number
): Promise<number | null> {
  if (!steamId) return null;
  const result = await getSteamOwnedGame(steamId, appId);
  return result?.playtimeMinutes ?? null;
}

/**
 * Fetches friends who own/play this game. Requires Steam login.
 * Uses GetFriendList + GetOwnedGames (with appids_filter) + GetPlayerSummaries.
 */
export async function getFriendsPlayingGame(
  steamId: string | undefined,
  appId: number
): Promise<FriendPlayingGame[]> {
  if (!steamId) return [];

  const friends = await getSteamFriendList(steamId);
  const friendIds = friends?.map((f) => f.steamid) ?? [];
  if (friendIds.length === 0) return [];

  const toCheck = friendIds.slice(0, FRIENDS_PLAYING_LIMIT);
  const ownershipResults = await Promise.all(
    toCheck.map(async (fid) => {
      const owned = await getSteamOwnedGame(fid, appId);
      return owned ? { steamId: fid, playtimeMinutes: owned.playtimeMinutes } : null;
    })
  );

  const playing = ownershipResults.filter(
    (r): r is { steamId: string; playtimeMinutes: number } => r !== null
  );
  if (playing.length === 0) return [];

  const summaries = await getSteamPlayerSummaries(playing.map((p) => p.steamId));
  const summaryMap = new Map(summaries.map((s) => [s.steamid, s]));

  return playing.map((p) => {
    const s = summaryMap.get(p.steamId);
    return {
      steamId: p.steamId,
      personaName: s?.personaname ?? "Unknown",
      avatarUrl: s?.avatar,
      playtimeMinutes: p.playtimeMinutes,
    };
  });
}