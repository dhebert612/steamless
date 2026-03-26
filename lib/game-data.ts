import type { GameDetails, GameBundle, PlayerProgress, SimilarGame, FriendPlayingGame } from "./game-types";
import { getSteamPlayerCount, getSteamPrice, getSteamPackageIds, getSteamPackageDetails, getSteamBundlesFromPage, getSteamPlayerAchievements, getSteamFriendList, getSteamOwnedGame, getSteamPlayerSummaries } from "./steam-api";
import { getSteamSpyPlaytime } from "./steamspy";
import {
  isValidCurrency,
  DEFAULT_CURRENCY,
  CC_TO_CURRENCY,
  formatPriceByCc,
  formatPriceByIso,
} from "./currency";
import { getRateToUsd, convertCurrency } from "./currency-rates";
import { getGameFromDb, getSimilarGamesFromDb } from "./crud";

/** Steam CDN URL for game header image (landscape, ~460×215). */
export function getSteamHeaderImageUrl(appId: number): string {
  return `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/library_600x900_2x.jpg`;
}

/** Steam CDN URL for Library Hero (3840×1240), used as page background. */
export function getSteamLibraryHeroUrl(appId: number): string {
  return `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/library_hero.jpg`;
}

/** Parse stored string (JSON array or comma-separated) into string[]. */
export function parseStringArray(value: string): string[] {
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

  const iso = CC_TO_CURRENCY[cc] ?? "USD";

  const [activePlayerCount, steamPrice, steamSpyPlaytime, rate] = await Promise.all([
    getSteamPlayerCount(id),
    getSteamPrice(id, cc),
    getSteamSpyPlaytime(id),
    iso !== "USD" ? getRateToUsd(iso) : Promise.resolve(1),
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

  let finalPrice: number;
  let finalPriceFormatted: string | undefined;
  let finalInitialFormatted: string | undefined;

  if (steamPrice && steamPrice.price === 0) {
    finalPrice = 0;
    finalPriceFormatted = "Free";
  } else if (steamPrice) {
    const steamIso = steamPrice.currency?.toUpperCase();
    if (!steamIso || steamIso === iso) {
      // Steam returned the correct currency — use directly
      finalPrice = steamPrice.price;
      finalPriceFormatted = steamPrice.priceFormatted;
      finalInitialFormatted =
        steamPrice.initialFormatted ??
        (steamPrice.initialPrice != null && steamIso
          ? formatPriceByIso(steamPrice.initialPrice, steamIso)
          : undefined);
    } else {
      // Mismatch: Steam returned a different currency — convert both final and initial prices
      const converted = await convertCurrency(steamPrice.price, steamIso, iso);
      if (converted != null) {
        finalPrice = converted;
        finalPriceFormatted = formatPriceByCc(converted, cc);
        if (steamPrice.initialPrice != null) {
          const convertedInitial = await convertCurrency(steamPrice.initialPrice, steamIso, iso);
          if (convertedInitial != null) {
            finalInitialFormatted = formatPriceByCc(convertedInitial, cc);
          } else {
            finalInitialFormatted =
              steamPrice.initialFormatted ??
              formatPriceByIso(steamPrice.initialPrice, steamIso);
          }
        }
      } else {
        // Conversion failed (rate missing) — fall back to whatever Steam returned
        finalPrice = steamPrice.price;
        finalPriceFormatted = steamPrice.priceFormatted;
        finalInitialFormatted =
          steamPrice.initialFormatted ??
          (steamPrice.initialPrice != null
            ? formatPriceByIso(steamPrice.initialPrice, steamIso)
            : undefined);
      }
    }
  } else if (priceNum === 0) {
    finalPrice = 0;
    finalPriceFormatted = "Free";
  } else {
    // No Steam price — fall back to DB price × exchange rate
    if (rate == null) {
      // Rate not available — show USD price rather than mislabel the currency
      finalPrice = priceNum;
      finalPriceFormatted = formatPriceByCc(priceNum, "us");
    } else {
      finalPrice = priceNum * rate;
      finalPriceFormatted = formatPriceByCc(finalPrice, cc);
    }
  }

  return {
    id: dbGame.id,
    name: dbGame.name,
    releaseDate: releaseDateStr,
    price: finalPrice,
    priceFormatted: finalPriceFormatted,
    discountPercent: steamPrice?.discountPercent,
    initialFormatted: finalInitialFormatted,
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
    averagePlaytimeMinutes: steamSpyPlaytime?.averageForever ?? undefined,
    average2WeeksMinutes: steamSpyPlaytime?.average2Weeks ?? undefined,
  };
}

/** Overly broad genres that cause irrelevant matches (e.g. Strategy matches Dota 2 with Bloons TD 6) */
export const BROAD_STEAM_GENRES = new Set([
  "strategy",
  "action",
  "adventure",
  "indie",
  "casual",
  "rpg",
  "free to play",
]);

/** Parse stored string (JSON array or comma-separated) into normalized lowercase set for matching. */
function parseToSet(value: string): Set<string> {
  const arr = parseStringArray(value);
  return new Set(arr.map((s) => s.trim().toLowerCase()).filter(Boolean));
}

/**
 * Scores a candidate game's relevance (higher = more similar).
 * Weights: genre +3, category +1, publisher +4, developer +3.
 */
function scoreSimilarity(
  candidate: { genres: string; categories: string; publisher: string; developers: string },
  targetGenres: Set<string>,
  targetCategories: Set<string>,
  targetPublisher: string | undefined,
  targetDevelopers: Set<string>
): number {
  const cGenres = parseToSet(candidate.genres);
  const cCats = parseToSet(candidate.categories);
  const cDevs = parseToSet(candidate.developers);
  const cPublisher = candidate.publisher?.trim().toLowerCase();

  let score = 0;
  for (const g of targetGenres) {
    if (cGenres.has(g)) score += 3;
  }
  for (const c of targetCategories) {
    if (cCats.has(c)) score += 1;
  }
  if (targetPublisher && cPublisher && (cPublisher.includes(targetPublisher) || targetPublisher.includes(cPublisher))) score += 4;
  for (const d of targetDevelopers) {
    if (cDevs.has(d)) score += 3;
  }
  return score;
}

/**
 * Fetches similar games by genre, category (features), developer, and publisher from DB.
 * Prioritizes same developer/publisher (e.g. Ninja Kiwi for Bloons TD 6) so those appear first.
 * Never uses broad genres (Strategy, Action) - they match unrelated games.
 */
export async function getSimilarGames(
  excludeId: number,
  genres: string[],
  categories: string[],
  publisher?: string,
  developers?: string[],
  limit = 8,
  excludeName?: string
): Promise<SimilarGame[]> {
  // Never use broad genres (Strategy, Action, etc.) - they match unrelated games.
  const genresToUse = genres.filter(
    (g) => g?.trim() && !BROAD_STEAM_GENRES.has(g.trim().toLowerCase())
  );
  const devs = developers ?? [];
  const cats = categories.filter((c) => c?.trim());

  const targetGenres = new Set(genresToUse.map((g) => g.trim().toLowerCase()));
  const targetCategories = new Set(cats.map((c) => c.trim().toLowerCase()));
  const targetDevelopers = new Set(devs.map((d) => d.trim().toLowerCase()));
  const targetPublisher = publisher?.trim().toLowerCase();

  // Phase 1: When we have publisher/developer, fetch same-studio games first (they're most relevant).
  // Phase 2: Only pad with genre/category matches when we have specific genres (not broad).
  // Category-only matches (e.g. Single-player, Co-op) return unrelated games like Valve titles.
  let dbGames: Awaited<ReturnType<typeof getSimilarGamesFromDb>> = [];
  if (publisher?.trim() || devs.length > 0) {
    const sameStudio = await getSimilarGamesFromDb(
      excludeId,
      [],
      [],
      publisher,
      devs.length > 0 ? devs : undefined,
      30
    );
    const sameStudioIds = new Set(sameStudio.map((g) => g.id));
    dbGames = sameStudio;
    // Only pad with genre/category matches when we have specific genres; category-only is too broad
    if (dbGames.length < limit * 2 && genresToUse.length > 0) {
      const others = await getSimilarGamesFromDb(
        excludeId,
        genresToUse,
        cats,
        undefined,
        undefined,
        50
      );
      for (const g of others) {
        if (!sameStudioIds.has(g.id)) dbGames.push(g);
      }
    }
  } else {
    dbGames = await getSimilarGamesFromDb(
      excludeId,
      genresToUse,
      cats,
      undefined,
      undefined,
      60
    );
  }

  const scored = dbGames
    .map((g) => ({
      game: g,
      score: scoreSimilarity(g, targetGenres, targetCategories, targetPublisher, targetDevelopers),
    }))
    .filter((s) => s.score >= 3)
    .sort((a, b) => b.score - a.score);

  const excludeNameLower = excludeName?.trim().toLowerCase();
  const seen = new Set<string>();
  const result: SimilarGame[] = [];
  for (const { game } of scored) {
    if (game.id === excludeId) continue;
    if (excludeNameLower && game.name.trim().toLowerCase() === excludeNameLower) continue;
    const key = game.name.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({
      id: game.id,
      name: game.name,
      image: getSteamHeaderImageUrl(game.id),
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
  const iso = CC_TO_CURRENCY[cc] ?? "USD";

  const packageIds = await getSteamPackageIds(appId, cc);
  const details = await Promise.all(
    packageIds.slice(0, limit * 5).map((id) => getSteamPackageDetails(id, cc))
  );

  const bundles: GameBundle[] = [];
  for (const d of details) {
    if (!d || d.apps.length < 2) continue;
    if (!d.apps.some((a) => a.id === appId)) continue;

    let bundlePrice = d.price;
    let bundlePriceFormatted = d.priceFormatted;
    let bundleInitialFormatted = d.initialFormatted;

    // Detect currency mismatch (Steam returned a different currency than requested)
    const bundleIso = (d.currencyCode ?? "USD").toUpperCase();
    if (bundleIso !== iso && d.price > 0) {
      const converted = await convertCurrency(d.price, bundleIso, iso);
      if (converted != null) {
        bundlePrice = converted;
        bundlePriceFormatted = formatPriceByCc(converted, cc);
        if (d.initialPrice != null) {
          const convertedInitial = await convertCurrency(d.initialPrice, bundleIso, iso);
          if (convertedInitial != null) {
            bundleInitialFormatted = formatPriceByCc(convertedInitial, cc);
          } else {
            bundleInitialFormatted =
              d.initialFormatted ?? formatPriceByIso(d.initialPrice, bundleIso);
          }
        }
      }
    }

    bundles.push({
      packageId: d.packageId,
      name: d.name,
      headerImage: d.headerImage,
      apps: d.apps,
      price: bundlePrice,
      priceFormatted: bundlePriceFormatted,
      initialFormatted: bundleInitialFormatted,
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


const FRIENDS_PLAYING_LIMIT = 100;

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