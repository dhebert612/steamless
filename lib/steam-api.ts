/**
 * Steam API helpers. Steam allows ~100k requests/day for steampowered.com.
 * We use in-memory cache + fetch cache to stay well under the limit.
 */

import { formatPriceByIso } from "./currency";

const PLAYER_CACHE_SECONDS = parseInt(
  process.env.STEAM_PLAYER_COUNT_CACHE_SECONDS ?? "600",
  10
); // 10 min default

const PRICE_CACHE_SECONDS = parseInt(
  process.env.STEAM_PRICE_CACHE_SECONDS ?? "86400",
  10
); // 1 day default

/** Store region for pricing (e.g. 'us' USD, 'ca' CAD). Default: us */
const STORE_CC = process.env.STEAM_STORE_CC ?? "us";

/** Steam sometimes sends `discount_percent` as a string; normalize for comparisons and spreads. */
function parseSteamDiscountPercent(raw: unknown): number | undefined {
  if (typeof raw === "number" && Number.isFinite(raw) && raw > 0) {
    return Math.round(raw);
  }
  if (typeof raw === "string" && raw.trim() !== "") {
    const n = parseInt(raw, 10);
    if (Number.isFinite(n) && n > 0) return n;
  }
  return undefined;
}

function normalizeSteamCurrencyIso(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const t = raw.trim();
  return t ? t.toUpperCase() : undefined;
}

/** In-memory cache: "appId:cc" -> { price, priceFormatted, currency?, discountPercent?, initialPrice?, initialFormatted?, expiresAt } */
const priceCache = new Map<
  string,
  { price: number; priceFormatted: string; currency?: string; discountPercent?: number; initialPrice?: number; initialFormatted?: string; expiresAt: number }
>();
const playerCache = new Map<
  number,
  { count: number; expiresAt: number }
>();
/** In-flight player requests: appId -> Promise */
const playerInFlight = new Map<number, Promise<number | null>>();
/** In-flight price requests: "appId:cc" -> Promise */
const priceInFlight = new Map<string, Promise<SteamPriceResult | null>>();

function isCacheValid(entry: { expiresAt: number }): boolean {
  return Date.now() < entry.expiresAt;
}

/**
 * Fetches the current player count for a Steam app.
 * Uses Steam's GetNumberOfCurrentPlayers endpoint (no API key required).
 * Cached in-memory (TTL) and via Next.js fetch cache to respect ~100k/day limit.
 * @param appId Steam App ID (e.g. 730 for CS2, 1934300 for Armored Brigade II)
 * @returns Current player count, or null if unavailable
 */
export async function getSteamPlayerCount(appId: number): Promise<number | null> {
  const cached = playerCache.get(appId);
  if (cached && isCacheValid(cached)) {
    return cached.count;
  }

  const existing = playerInFlight.get(appId);
  if (existing) {
    return existing;
  }

  const promise = fetchPlayerCount(appId);
  playerInFlight.set(appId, promise);
  try {
    const result = await promise;
    if (result !== null) {
      playerCache.set(appId, {
        count: result,
        expiresAt: Date.now() + PLAYER_CACHE_SECONDS * 1000,
      });
    }
    return result;
  } finally {
    playerInFlight.delete(appId);
  }
}

async function fetchPlayerCount(appId: number): Promise<number | null> {
  try {
    const res = await fetch(
      `https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=${appId}`,
      { cache: "no-store" }
    );
    const data = await res.json();
    if (data?.response?.result === 1) {
      return data.response.player_count;
    }
    return null;
  } catch {
    return null;
  }
}

export interface SteamPriceResult {
  price: number;
  priceFormatted: string;
  /** ISO 4217 currency code Steam actually used (e.g. "EUR", "USD"). */
  currency?: string;
  /** Discount percentage (0–100). Present when on sale. */
  discountPercent?: number;
  /** Original price as a raw number (pre-discount). Used for currency conversion. */
  initialPrice?: number;
  /** Original price formatted (e.g. "$39.99"). Present when discounted. */
  initialFormatted?: string;
}

/**
 * Fetches the current store price for a Steam app.
 * Uses Steam Store appdetails endpoint. Cached for 1 day by default.
 * @param appId Steam App ID
 * @param cc Currency/region code (e.g. 'us', 'ca', 'uk'). Defaults to env or 'us'.
 * @returns Price + formatted string, or null if unavailable (e.g. free, not found)
 */
export async function getSteamPrice(
  appId: number,
  cc: string = STORE_CC
): Promise<SteamPriceResult | null> {
  const cacheKey = `${appId}:${cc}`;
  const cached = priceCache.get(cacheKey);
  if (cached && isCacheValid(cached)) {
    return {
      price: cached.price,
      priceFormatted: cached.priceFormatted,
      ...(cached.currency && { currency: cached.currency }),
      ...(cached.discountPercent != null && { discountPercent: cached.discountPercent }),
      ...(cached.initialPrice != null && { initialPrice: cached.initialPrice }),
      ...(cached.initialFormatted && { initialFormatted: cached.initialFormatted }),
    };
  }

  const existing = priceInFlight.get(cacheKey);
  if (existing) {
    return existing;
  }

  const promise = fetchSteamPrice(appId, cc);
  priceInFlight.set(cacheKey, promise);
  try {
    const result = await promise;
    if (result !== null) {
      priceCache.set(cacheKey, {
        price: result.price,
        priceFormatted: result.priceFormatted,
        ...(result.currency && { currency: result.currency }),
        ...(result.discountPercent != null && { discountPercent: result.discountPercent }),
        ...(result.initialPrice != null && { initialPrice: result.initialPrice }),
        ...(result.initialFormatted && { initialFormatted: result.initialFormatted }),
        expiresAt: Date.now() + PRICE_CACHE_SECONDS * 1000,
      });
    }
    return result;
  } finally {
    priceInFlight.delete(cacheKey);
  }
}

async function fetchSteamPrice(
  appId: number,
  cc: string
): Promise<SteamPriceResult | null> {
  try {
    const res = await fetch(
      `https://store.steampowered.com/api/appdetails?appids=${appId}&cc=${cc}`,
      { next: { revalidate: PRICE_CACHE_SECONDS } }
    );
    const data = await res.json();
    const app = data?.[String(appId)];
    if (!app?.success || !app.data) return null;

    const { is_free, price_overview } = app.data;
    if (is_free) {
      return { price: 0, priceFormatted: "Free" };
    }
    if (!price_overview?.final) return null;

    const finalRaw =
      typeof price_overview.final === "number" ? price_overview.final : 0;
    const price = finalRaw / 100;
    const priceFormatted =
      price_overview.final_formatted ?? `$${price.toFixed(2)}`;
    const steamCurrency = normalizeSteamCurrencyIso(price_overview.currency);
    const initialRaw =
      typeof price_overview.initial === "number" && price_overview.initial > 0
        ? price_overview.initial
        : undefined;
    /** True when list price (cents) is above sale price — some regions omit or zero `discount_percent`. */
    const onSaleByCents =
      initialRaw != null && finalRaw > 0 && initialRaw > finalRaw;

    let discountPercent = parseSteamDiscountPercent(price_overview.discount_percent);
    if (discountPercent == null && onSaleByCents && initialRaw != null) {
      const inferred = Math.round((1 - finalRaw / initialRaw) * 100);
      if (inferred > 0 && inferred < 100) discountPercent = inferred;
    }

    let initialPrice =
      onSaleByCents && initialRaw != null ? initialRaw / 100 : undefined;
    if (
      initialPrice == null &&
      discountPercent != null &&
      discountPercent > 0 &&
      discountPercent < 100 &&
      price > 0
    ) {
      const derived = price / (1 - discountPercent / 100);
      if (derived > price * 1.001) initialPrice = derived;
    }
    const rawInitialFormatted =
      typeof price_overview.initial_formatted === "string"
        ? price_overview.initial_formatted.trim()
        : "";
    const initialFormatted =
      initialPrice != null && steamCurrency
        ? rawInitialFormatted || formatPriceByIso(initialPrice, steamCurrency)
        : undefined;
    return {
      price,
      priceFormatted,
      ...(steamCurrency && { currency: steamCurrency }),
      ...(discountPercent != null && { discountPercent }),
      ...(initialPrice != null && { initialPrice }),
      ...(initialFormatted && { initialFormatted }),
    };
  } catch {
    return null;
  }
}

/** Package/bundle details from Steam packagedetails API */
export interface SteamPackageDetails {
  packageId: number;
  name: string;
  /** Header image URL for the bundle */
  headerImage: string;
  /** Apps in this package: { id, name } */
  apps: { id: number; name: string }[];
  /** Price in dollars (final) */
  price: number;
  /** Formatted price (e.g. "CDN$ 23.38") */
  priceFormatted: string;
  /** Original price before discount, as a raw number */
  initialPrice?: number;
  /** Formatted original price */
  initialFormatted?: string;
  /** Discount percentage (0–100) */
  discountPercent?: number;
  /** Bundle savings text (e.g. "Save 10% off all 2 items!") */
  saveText?: string;
  /** ISO 4217 currency code Steam returned for this package (e.g. "USD", "EUR") */
  currencyCode?: string;
}

const packageCache = new Map<
  string,
  { data: SteamPackageDetails; expiresAt: number }
>();
const packageInFlight = new Map<string, Promise<SteamPackageDetails | null>>();

/**
 * Fetches package IDs (bundles) that include this app from Steam appdetails.
 * Uses package_groups and packages array. Pass cc for region-consistent results.
 */
export async function getSteamPackageIds(
  appId: number,
  cc: string = STORE_CC
): Promise<number[]> {
  try {
    const res = await fetch(
      `https://store.steampowered.com/api/appdetails?appids=${appId}&cc=${cc}`,
      { next: { revalidate: PRICE_CACHE_SECONDS } }
    );
    const data = await res.json();
    const app = data?.[String(appId)];
    if (!app?.success || !app.data) return [];

    const ids = new Set<number>();

    // Top-level packages array (e.g. [331501, 358693])
    const packages = app.data.packages;
    if (Array.isArray(packages)) {
      for (const p of packages) {
        if (typeof p === "number") ids.add(p);
      }
    }

    // package_groups.subs (more detailed, may have packages not in top-level array)
    const groups = app.data.package_groups as Array<{ subs?: Array<{ packageid?: number }> }> | undefined;
    if (Array.isArray(groups)) {
      for (const g of groups) {
        for (const sub of g.subs ?? []) {
          if (typeof sub?.packageid === "number") ids.add(sub.packageid);
        }
      }
    }

    return [...ids];
  } catch {
    return [];
  }
}

/**
 * Fetches package/bundle details from Steam packagedetails API.
 * @param packageId Steam package (sub) ID
 * @param cc Currency/region code (e.g. 'us', 'ca')
 */
export async function getSteamPackageDetails(
  packageId: number,
  cc: string = STORE_CC
): Promise<SteamPackageDetails | null> {
  const cacheKey = `${packageId}:${cc}`;
  const cached = packageCache.get(cacheKey);
  if (cached && isCacheValid(cached)) return cached.data;

  const existing = packageInFlight.get(cacheKey);
  if (existing) return existing;

  const promise = fetchPackageDetails(packageId, cc);
  packageInFlight.set(cacheKey, promise);
  try {
    const result = await promise;
    if (result !== null) {
      packageCache.set(cacheKey, {
        data: result,
        expiresAt: Date.now() + PRICE_CACHE_SECONDS * 1000,
      });
    }
    return result;
  } finally {
    packageInFlight.delete(cacheKey);
  }
}

async function fetchPackageDetails(
  packageId: number,
  cc: string
): Promise<SteamPackageDetails | null> {
  try {
    const res = await fetch(
      `https://store.steampowered.com/api/packagedetails?packageids=${packageId}&cc=${cc}`,
      { next: { revalidate: PRICE_CACHE_SECONDS } }
    );
    const data = await res.json();
    const pkg = data?.[String(packageId)];
    if (!pkg?.success || !pkg.data) return null;

    const d = pkg.data;
    const apps = (d.apps as Array<{ id: number; name: string }>) ?? [];
    const priceObj = d.price as {
      initial?: number;
      final?: number;
      discount_percent?: number;
      currency?: string;
    } | undefined;

    const initialCents = priceObj?.initial ?? 0;
    const finalCents = priceObj?.final ?? 0;
    const onSaleByCents =
      initialCents > 0 && finalCents > 0 && initialCents > finalCents;

    let discountPercent = parseSteamDiscountPercent(priceObj?.discount_percent);
    if (discountPercent == null && onSaleByCents) {
      const inferred = Math.round((1 - finalCents / initialCents) * 100);
      if (inferred > 0 && inferred < 100) discountPercent = inferred;
    }

    const currencyCode = normalizeSteamCurrencyIso(priceObj?.currency) ?? "USD";
    const initialPrice = onSaleByCents ? initialCents / 100 : undefined;
    const price = finalCents / 100;

    const formatPrice = (cents: number) => {
      if (cents === 0) return "Free";
      const n = cents / 100;
      try {
        return new Intl.NumberFormat("en-US", {
          style: "currency",
          currency: currencyCode,
        }).format(n);
      } catch {
        return `$${n.toFixed(2)}`;
      }
    };

    return {
      packageId,
      name: d.name ?? "Bundle",
      headerImage:
        d.header_image ??
        d.page_image ??
        `https://cdn.cloudflare.steamstatic.com/steam/apps/${apps[0]?.id ?? 0}/header.jpg`,
      apps,
      currencyCode,
      price,
      priceFormatted: formatPrice(finalCents),
      initialPrice,
      initialFormatted:
        initialPrice != null && discountPercent != null
          ? formatPrice(initialCents)
          : undefined,
      ...(discountPercent != null && { discountPercent }),
      saveText: apps.length > 1 ? `Save on all ${apps.length} items!` : undefined,
    };
  } catch {
    return null;
  }
}

/** Bundle info extracted from Steam app page HTML (for "Complete your collection" bundles) */
export interface SteamPageBundle {
  bundleId: number;
  name: string;
  storeUrl: string;
  /** App IDs parsed from "Includes X items" section, if available */
  appIds: number[];
  price: number;
  priceFormatted: string;
  initialFormatted?: string;
  discountPercent?: number;
}

const pageBundleCache = new Map<
  string,
  { data: SteamPageBundle[]; expiresAt: number }
>();
const PAGE_BUNDLE_CACHE_SECONDS = 3600; // 1 hour

/** Matches prices: $39.17, CDN$ 35.58, £29.99, €34.99, ¥1,980, R$ 99, ₩22,000, ₹999, ฿299, etc. */
const PRICE_RE =
  /\$[\d,]+\.?\d*|CDN\$\s*[\d,]+\.?\d*|£[\d,]+\.?\d*|€[\d,]+\.?\d*|¥[\d,]+\.?\d*|R\$\s*[\d,]+\.?\d*|₩[\d,]+\.?\d*|₹[\d,]+\.?\d*|฿[\d,]+\.?\d*|Fr\.?\s*[\d,]+\.?\d*|kr[\s]*[\d,]+\.?\d*/gi;

/** Decode common HTML entities that might hide currency symbols */
function decodePriceBlock(block: string): string {
  return block
    .replace(/&#36;/g, "$")
    .replace(/&#163;/g, "£")
    .replace(/&#164;/g, "¤")
    .replace(/&#165;/g, "¥")
    .replace(/&#8364;/g, "€")
    .replace(/&nbsp;/g, " ");
}

function parsePriceFromMatch(match: string): { value: number; formatted: string } {
  const numStr = match.replace(/[^\d.,]/g, "").replace(",", "");
  const value = parseFloat(numStr) || 0;
  return { value, formatted: match.trim() };
}

/**
 * Fetches the Steam app page and extracts "Complete your collection" bundle IDs
 * that are not exposed in the appdetails API. Used as fallback when packages
 * from appdetails return no bundles. Pass cc for region-specific pricing.
 */
export async function getSteamBundlesFromPage(
  appId: number,
  cc: string = STORE_CC
): Promise<SteamPageBundle[]> {
  const cacheKey = `${appId}:${cc}`;
  const cached = pageBundleCache.get(cacheKey);
  if (cached && isCacheValid(cached)) return cached.data;

  try {
    const res = await fetch(
      `https://store.steampowered.com/app/${appId}/?cc=${cc}`,
      {
        next: { revalidate: PAGE_BUNDLE_CACHE_SECONDS },
        headers: {
          "Accept-Language": "en-US,en;q=0.9",
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        },
      }
    );
    const html = await res.text();

    const bundles: SteamPageBundle[] = [];
    const seen = new Set<number>();

    // Match bundle links: store.steampowered.com/bundle/42349/Legion_of_Bloons_Tower_Defense_Bundle
    const bundleLinkRe =
      /store\.steampowered\.com\/bundle\/(\d+)\/([^/?\s&"']+)/gi;
    let m: RegExpExecArray | null;
    while ((m = bundleLinkRe.exec(html)) !== null) {
      const id = parseInt(m[1], 10);
      if (seen.has(id)) continue;
      seen.add(id);
      const slug = m[2];
      const name = slug.replace(/_/g, " ");
      bundles.push({
        bundleId: id,
        name,
        storeUrl: `https://store.steampowered.com/bundle/${id}/`,
        appIds: [],
        price: 0,
        priceFormatted: "",
      });
    }

    // Enrich with app IDs and prices
    const includesRe = /Includes\s+\d+\s+items?:\s*([\s\S]*?)(?=Bundle info|Add to Cart|addBundleToCart|$)/gi;
    let blockIdx = 0;
    while ((m = includesRe.exec(html)) !== null && blockIdx < bundles.length) {
      const block = m[1];
      const appIdRe = /store\.steampowered\.com\/app\/(\d+)/g;
      const ids: number[] = [];
      let am: RegExpExecArray | null;
      while ((am = appIdRe.exec(block)) !== null) {
        ids.push(parseInt(am[1], 10));
      }
      if (bundles[blockIdx] && ids.length > 0) {
        bundles[blockIdx].appIds = [...new Set(ids)];
      }
      blockIdx++;
    }

    // Extract prices and discounts: find addBundleToCart(bundleId) and look backwards
    for (const bundle of bundles) {
      const addCartRe = new RegExp(
        `addBundleToCart\\s*\\(\\s*${bundle.bundleId}\\s*\\)`,
        "i"
      );
      const addCartMatch = addCartRe.exec(html);
      if (addCartMatch) {
        const blockStart = Math.max(0, addCartMatch.index - 1000);
        const rawBlock = html.substring(blockStart, addCartMatch.index);
        const block = decodePriceBlock(rawBlock);
        const priceMatches = block.match(PRICE_RE);
        if (priceMatches && priceMatches.length > 0) {
          const last = parsePriceFromMatch(priceMatches[priceMatches.length - 1]);
          bundle.price = last.value;
          bundle.priceFormatted = last.formatted;
          if (priceMatches.length > 1) {
            const first = parsePriceFromMatch(priceMatches[0]);
            // Only show original price when it's actually higher (avoids duplicate identical prices)
            if (first.value > last.value) {
              bundle.initialFormatted = first.formatted;
              bundle.discountPercent = Math.round(
                ((first.value - last.value) / first.value) * 100
              );
            }
          }
        } else {
          // Fallback: look for data-price-final (cents) in HTML near this bundle
          const nearHtml = html.substring(
            Math.max(0, addCartMatch.index - 1500),
            addCartMatch.index + 200
          );
          const dataPriceMatch = nearHtml.match(
            /data-price-final["\s]*[:=]["\s]*(\d+)/
          );
          if (dataPriceMatch) {
            const cents = parseInt(dataPriceMatch[1], 10);
            bundle.price = cents / 100;
            bundle.priceFormatted = ""; // Formatted in game-data fallback
          }
        }
        // Use -X% from block when present (Steam often shows discount without strikethrough original)
        const discountMatch = block.match(/-(\d+)%/);
        if (discountMatch) {
          bundle.discountPercent = parseInt(discountMatch[1], 10);
        }
      }
    }

    if (bundles.length > 0) {
      pageBundleCache.set(cacheKey, {
        data: bundles,
        expiresAt: Date.now() + PAGE_BUNDLE_CACHE_SECONDS * 1000,
      });
    }
    return bundles;
  } catch {
    return [];
  }
}

/** Owned game from GetOwnedGames */
export interface SteamOwnedGame {
  appid: number;
  name: string;
  playtime_forever: number; // minutes
  img_icon_url: string;
  rtime_last_played?: number; // unix timestamp
}

/**
 * Fetches the list of games owned by a Steam user.
 * Requires STEAM_API_KEY. Returns null if profile is private or key missing.
 */
export async function getSteamOwnedGames(
  steamId: string
): Promise<SteamOwnedGame[] | null> {
  const apiKey = process.env.STEAM_API_KEY;
  if (!apiKey) return null;

  try {
    const res = await fetch(
      `https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?key=${apiKey}&steamid=${steamId}&include_appinfo=1&include_played_free_games=1`,
      { next: { revalidate: 600 } }
    );
    const data = await res.json();
    const games = data?.response?.games;
    if (!Array.isArray(games)) return null;

    return games.map((g: Record<string, unknown>) => ({
      appid: g.appid as number,
      name: (g.name as string) ?? "",
      playtime_forever: (g.playtime_forever as number) ?? 0,
      img_icon_url: (g.img_icon_url as string) ?? "",
      rtime_last_played: g.rtime_last_played as number | undefined,
    }));
  } catch {
    return null;
  }
}

/** Steam friend entry */
export interface SteamFriend {
  steamid: string;
  relationship: string;
  friend_since: number; // unix timestamp
  personaname?: string;
  avatarfull?: string;
  /**
   * Steam persona state indicating online status:
   * 0 = Offline, 1 = Online, 2 = Busy, 3 = Away, 4 = Snooze, 5 = Looking to trade, 6 = Looking to play
   * Any value >= 1 means the user is currently online in some capacity.
   */
  personastate?: number;
  /**
   * Unix timestamp of when the user last logged off.
   * Only available if the user's profile visibility allows it.
   * Used to display "Last seen X ago" for offline friends.
   */
  lastlogoff?: number;
}

/**
 * Fetches the friend list for a Steam user, enriched with persona names and avatars.
 * Requires STEAM_API_KEY. Returns null if profile is private or key missing.
 */
export async function getSteamFriendList(
  steamId: string
): Promise<SteamFriend[] | null> {
  const apiKey = process.env.STEAM_API_KEY;
  if (!apiKey) return null;

  try {
    const res = await fetch(
      `https://api.steampowered.com/ISteamUser/GetFriendList/v1/?key=${apiKey}&steamid=${steamId}&relationship=friend`,
      { next: { revalidate: 600 } }
    );
    const data = await res.json();
    const friends = data?.friendslist?.friends;
    if (!Array.isArray(friends)) return null;

    // Enrich with player summaries (batch up to 100 at a time)
    const steamIds = friends.map((f: Record<string, unknown>) => f.steamid as string);
    // Store enriched player data including online status and last logoff time
    const summaryMap = new Map<string, {
      personaname: string;
      avatarfull: string;
      personastate?: number;
      lastlogoff?: number;
    }>();

    for (let i = 0; i < steamIds.length; i += 100) {
      const batch = steamIds.slice(i, i + 100).join(",");
      try {
        const summaryRes = await fetch(
          `https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key=${apiKey}&steamids=${batch}`,
          { next: { revalidate: 600 } }
        );
        const summaryData = await summaryRes.json();
        const players = summaryData?.response?.players;
        if (Array.isArray(players)) {
          for (const p of players) {
            summaryMap.set(p.steamid, {
              personaname: p.personaname ?? "",
              avatarfull: p.avatarfull ?? "",
              // personastate: 0=Offline, 1=Online, 2=Busy, 3=Away, 4=Snooze, 5=Looking to trade, 6=Looking to play
              personastate: typeof p.personastate === "number" ? p.personastate : undefined,
              // lastlogoff: Unix timestamp of when user went offline (if profile allows visibility)
              lastlogoff: typeof p.lastlogoff === "number" ? p.lastlogoff : undefined,
            });
          }
        }
      } catch {
        // Continue without enrichment for this batch
      }
    }

    return friends.map((f: Record<string, unknown>) => {
      const sid = f.steamid as string;
      const summary = summaryMap.get(sid);
      return {
        steamid: sid,
        relationship: (f.relationship as string) ?? "friend",
        friend_since: (f.friend_since as number) ?? 0,
        personaname: summary?.personaname,
        avatarfull: summary?.avatarfull,
        personastate: summary?.personastate,
        lastlogoff: summary?.lastlogoff,
      };
    });
  } catch {
    return null;
  }
}

/** Achievement from GetPlayerAchievements (requires STEAM_API_KEY) */
export interface SteamPlayerAchievement {
  apiname: string;
  name: string;
  description: string;
  achieved: boolean;
  unlocktime?: number;
  icon?: string;
  icongray?: string;
}

/** Achievement schema from GetSchemaForGame (names, descriptions, icon URLs) */
export interface SteamAchievementSchema {
  name: string;
  displayName: string;
  description: string;
  hidden: boolean;
  icon: string;
  icongray: string;
}

/**
 * Fetches achievement schema (names, descriptions, icons) for a game.
 * Requires STEAM_API_KEY. Use this to enrich GetPlayerAchievements with descriptions and icon URLs.
 */
export async function getSteamSchemaForGame(
  appId: number,
  lang = "english"
): Promise<SteamAchievementSchema[] | null> {
  const apiKey = process.env.STEAM_API_KEY;
  if (!apiKey) return null;

  try {
    const res = await fetch(
      `https://api.steampowered.com/ISteamUserStats/GetSchemaForGame/v2/?key=${apiKey}&appid=${appId}&l=${lang}`,
      { next: { revalidate: 86400 } }
    );
    const data = (await res.json()) as {
      game?: {
        availableGameStats?: {
          achievements?: Array<{
            name: string;
            displayName: string;
            description: string;
            hidden?: number;
            icon?: string;
            icongray?: string;
          }>;
        };
      };
    };

    const achievements = data?.game?.availableGameStats?.achievements;
    if (!Array.isArray(achievements)) return null;

    return achievements.map((a) => ({
      name: a.name,
      displayName: a.displayName ?? a.name,
      description: a.description ?? "",
      hidden: a.hidden === 1,
      icon: a.icon ?? "",
      icongray: a.icongray ?? "",
    }));
  } catch {
    return null;
  }
}

/**
 * Checks if a Steam user owns a specific game. Uses appids_filter for efficiency.
 * Requires STEAM_API_KEY. Returns playtime in minutes or null if not owned/private.
 */
export async function getSteamOwnedGame(
  steamId: string,
  appId: number
): Promise<{ playtimeMinutes: number } | null> {
  const apiKey = process.env.STEAM_API_KEY;
  if (!apiKey) return null;

  try {
    const res = await fetch(
      `https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?key=${apiKey}&steamid=${steamId}&appids_filter[0]=${appId}&include_played_free_games=1`,
      { next: { revalidate: 300 } }
    );
    const data = (await res.json()) as {
      response?: { games?: Array<{ appid: number; playtime_forever: number }> };
    };
    const games = data?.response?.games ?? [];
    const game = games.find((g) => g.appid === appId);
    return game ? { playtimeMinutes: game.playtime_forever } : null;
  } catch {
    return null;
  }
}

/**
 * Fetches player summaries (name, avatar) for a list of Steam IDs.
 * Requires STEAM_API_KEY. Steam allows up to 100 steamids per request.
 */
export async function getSteamPlayerSummaries(
  steamIds: string[]
): Promise<Array<{ steamid: string; personaname: string; avatar?: string }>> {
  const apiKey = process.env.STEAM_API_KEY;
  if (!apiKey || steamIds.length === 0) return [];

  try {
    const ids = steamIds.slice(0, 100).join(",");
    const res = await fetch(
      `https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key=${apiKey}&steamids=${ids}`,
      { next: { revalidate: 300 } }
    );
    const data = (await res.json()) as {
      response?: {
        players?: Array<{
          steamid: string;
          personaname?: string;
          avatar?: string;
          avatarfull?: string;
        }>;
      };
    };
    const players = data?.response?.players ?? [];
    return players.map((p) => ({
      steamid: p.steamid,
      personaname: p.personaname ?? "Unknown",
      avatar: p.avatarfull ?? p.avatar,
    }));
  } catch {
    return [];
  }
}

/**
 * Fetches achievements for a Steam user in a specific game.
 * Enriches with GetSchemaForGame for descriptions and icon URLs when GetPlayerAchievements returns empty.
 * Requires STEAM_API_KEY. Returns null if key missing, profile private, or game has no achievements.
 */
export async function getSteamPlayerAchievements(
  steamId: string,
  appId: number
): Promise<{ achievements: SteamPlayerAchievement[]; gameName: string } | null> {
  const apiKey = process.env.STEAM_API_KEY;
  if (!apiKey) return null;

  try {
    const [playerData, schemaList] = await Promise.all([
      fetch(
        `https://api.steampowered.com/ISteamUserStats/GetPlayerAchievements/v1/?key=${apiKey}&steamid=${steamId}&appid=${appId}`,
        { next: { revalidate: 300 } }
      ).then((r) => r.json()) as Promise<{
        playerstats?: {
          success?: boolean;
          gameName?: string;
          achievements?: Array<{
            apiname: string;
            name: string;
            description: string;
            achieved: number;
            unlocktime?: number;
            icon?: string;
            icongray?: string;
          }>;
        };
      }>,
      getSteamSchemaForGame(appId),
    ]);

    const stats = playerData?.playerstats;
    if (!stats?.success || !Array.isArray(stats.achievements)) return null;

    const schemaMap = new Map<string, SteamAchievementSchema>();
    if (Array.isArray(schemaList)) {
      for (const a of schemaList) {
        schemaMap.set(a.name, a);
      }
    }

    const achievements: SteamPlayerAchievement[] = stats.achievements.map((a) => {
      const schema = schemaMap.get(a.apiname);
      return {
        apiname: a.apiname,
        name: schema?.displayName ?? a.name,
        description: schema?.description || a.description || "",
        achieved: a.achieved === 1,
        unlocktime: a.unlocktime,
        icon: schema?.icon || a.icon,
        icongray: schema?.icongray || a.icongray,
      };
    });

    return {
      achievements,
      gameName: stats.gameName ?? "",
    };
  } catch {
    return null;
  }
}

/* ═══════════════════════════════════════════════════════════════════════════
   GLOBAL ACHIEVEMENT PERCENTAGES
   ═══════════════════════════════════════════════════════════════════════════ */

/** Global achievement unlock percentage */
export interface SteamGlobalAchievement {
  name: string;
  percent: number;
}

const globalAchievementCache = new Map<
  number,
  { data: SteamGlobalAchievement[]; expiresAt: number }
>();
const globalAchievementInFlight = new Map<number, Promise<SteamGlobalAchievement[] | null>>();
const GLOBAL_ACHIEVEMENT_CACHE_SECONDS = 3600; // 1 hour

/**
 * Fetches global achievement unlock percentages for a game.
 * No API key required. Cached for 1 hour.
 * @param appId Steam App ID
 * @returns Array of achievements with their global unlock percentages
 */
export async function getSteamGlobalAchievementPercentages(
  appId: number
): Promise<SteamGlobalAchievement[] | null> {
  const cached = globalAchievementCache.get(appId);
  if (cached && isCacheValid(cached)) return cached.data;

  const existing = globalAchievementInFlight.get(appId);
  if (existing) return existing;

  const promise = fetchGlobalAchievementPercentages(appId);
  globalAchievementInFlight.set(appId, promise);
  try {
    const result = await promise;
    if (result !== null) {
      globalAchievementCache.set(appId, {
        data: result,
        expiresAt: Date.now() + GLOBAL_ACHIEVEMENT_CACHE_SECONDS * 1000,
      });
    }
    return result;
  } finally {
    globalAchievementInFlight.delete(appId);
  }
}

async function fetchGlobalAchievementPercentages(
  appId: number
): Promise<SteamGlobalAchievement[] | null> {
  try {
    const res = await fetch(
      `https://api.steampowered.com/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/?gameid=${appId}`,
      { next: { revalidate: GLOBAL_ACHIEVEMENT_CACHE_SECONDS } }
    );
    const data = (await res.json()) as {
      achievementpercentages?: {
        achievements?: Array<{ name: string; percent: number }>;
      };
    };
    const achievements = data?.achievementpercentages?.achievements;
    if (!Array.isArray(achievements)) return null;

    return achievements.map((a) => ({
      name: a.name,
      percent: a.percent,
    }));
  } catch {
    return null;
  }
}

/* ═══════════════════════════════════════════════════════════════════════════
   FULL GAME SCHEMA (ACHIEVEMENTS + STATS)
   ═══════════════════════════════════════════════════════════════════════════ */

/** Stat definition from game schema */
export interface SteamStatSchema {
  name: string;
  displayName: string;
}

/** Full game schema including achievements and stats */
export interface SteamGameSchema {
  gameName: string;
  achievements: SteamAchievementSchema[];
  stats: SteamStatSchema[];
}

/**
 * Fetches game details (genres, developers, publisher) from Steam appdetails endpoint.
 * Cached for 1 day. No API key required.
 * @param appId Steam App ID
 * @returns Object with genres, developers, and publisher arrays, or null if unavailable
 */
export async function getSteamAppDetails(
  appId: number
): Promise<{
  genres: string[];
  developers: string[];
  publisher: string | null;
} | null> {
  try {
    const res = await fetch(
      `https://store.steampowered.com/api/appdetails?appids=${appId}&cc=us`,
      { next: { revalidate: PRICE_CACHE_SECONDS } }
    );
    const data = await res.json();
    const app = data?.[String(appId)];
    if (!app?.success || !app.data) return null;

    const appData = app.data;
    
    // Extract genres
    const genres: string[] = [];
    if (Array.isArray(appData.genres)) {
      for (const g of appData.genres) {
        if (typeof g.description === "string") {
          genres.push(g.description);
        }
      }
    }

    // Extract developers
    const developers: string[] = [];
    if (Array.isArray(appData.developers)) {
      for (const d of appData.developers) {
        if (typeof d === "string") {
          developers.push(d);
        }
      }
    }

    // Extract publisher
    let publisher: string | null = null;
    if (Array.isArray(appData.publishers) && appData.publishers.length > 0) {
      const pub = appData.publishers[0];
      if (typeof pub === "string") {
        publisher = pub;
      }
    }

    return { genres, developers, publisher };
  } catch {
    return null;
  }
}

const gameSchemaCache = new Map<
  string,
  { data: SteamGameSchema; expiresAt: number }
>();
const gameSchemaInFlight = new Map<string, Promise<SteamGameSchema | null>>();
const GAME_SCHEMA_CACHE_SECONDS = 86400; // 24 hours

/**
 * Fetches the full game schema including achievements AND stats definitions.
 * Requires STEAM_API_KEY. Cached for 24 hours.
 * @param appId Steam App ID
 * @param lang Language code (default: english)
 * @returns Game schema with achievements and stats arrays
 */
export async function getSteamFullSchemaForGame(
  appId: number,
  lang = "english"
): Promise<SteamGameSchema | null> {
  const cacheKey = `${appId}:${lang}`;
  const cached = gameSchemaCache.get(cacheKey);
  if (cached && isCacheValid(cached)) return cached.data;

  const existing = gameSchemaInFlight.get(cacheKey);
  if (existing) return existing;

  const promise = fetchFullSchemaForGame(appId, lang);
  gameSchemaInFlight.set(cacheKey, promise);
  try {
    const result = await promise;
    if (result !== null) {
      gameSchemaCache.set(cacheKey, {
        data: result,
        expiresAt: Date.now() + GAME_SCHEMA_CACHE_SECONDS * 1000,
      });
    }
    return result;
  } finally {
    gameSchemaInFlight.delete(cacheKey);
  }
}

async function fetchFullSchemaForGame(
  appId: number,
  lang: string
): Promise<SteamGameSchema | null> {
  const apiKey = process.env.STEAM_API_KEY;
  if (!apiKey) return null;

  try {
    const res = await fetch(
      `https://api.steampowered.com/ISteamUserStats/GetSchemaForGame/v2/?key=${apiKey}&appid=${appId}&l=${lang}`,
      { next: { revalidate: GAME_SCHEMA_CACHE_SECONDS } }
    );
    const data = (await res.json()) as {
      game?: {
        gameName?: string;
        availableGameStats?: {
          achievements?: Array<{
            name: string;
            displayName: string;
            description: string;
            hidden?: number;
            icon?: string;
            icongray?: string;
          }>;
          stats?: Array<{
            name: string;
            displayName?: string;
          }>;
        };
      };
    };

    const game = data?.game;
    if (!game) return null;

    const rawAchievements = game.availableGameStats?.achievements ?? [];
    const rawStats = game.availableGameStats?.stats ?? [];

    return {
      gameName: game.gameName ?? "",
      achievements: rawAchievements.map((a) => ({
        name: a.name,
        displayName: a.displayName ?? a.name,
        description: a.description ?? "",
        hidden: a.hidden === 1,
        icon: a.icon ?? "",
        icongray: a.icongray ?? "",
      })),
      stats: rawStats.map((s) => ({
        name: s.name,
        displayName: s.displayName || s.name,
      })),
    };
  } catch {
    return null;
  }
}

/* ═══════════════════════════════════════════════════════════════════════════
   USER STATS FOR GAME
   ═══════════════════════════════════════════════════════════════════════════ */

/** User stat value */
export interface SteamUserStat {
  name: string;
  value: number;
}

const userStatsCache = new Map<
  string,
  { data: SteamUserStat[]; expiresAt: number }
>();
const userStatsInFlight = new Map<string, Promise<SteamUserStat[] | null>>();
const USER_STATS_CACHE_SECONDS = 300; // 5 minutes

/**
 * Fetches a user's stats for a specific game.
 * Requires STEAM_API_KEY. Cached for 5 minutes.
 * @param steamId Steam user ID
 * @param appId Steam App ID
 * @returns Array of user stats with values
 */
export async function getSteamUserStatsForGame(
  steamId: string,
  appId: number
): Promise<SteamUserStat[] | null> {
  const cacheKey = `${steamId}:${appId}`;
  const cached = userStatsCache.get(cacheKey);
  if (cached && isCacheValid(cached)) return cached.data;

  const existing = userStatsInFlight.get(cacheKey);
  if (existing) return existing;

  const promise = fetchUserStatsForGame(steamId, appId);
  userStatsInFlight.set(cacheKey, promise);
  try {
    const result = await promise;
    if (result !== null) {
      userStatsCache.set(cacheKey, {
        data: result,
        expiresAt: Date.now() + USER_STATS_CACHE_SECONDS * 1000,
      });
    }
    return result;
  } finally {
    userStatsInFlight.delete(cacheKey);
  }
}

async function fetchUserStatsForGame(
  steamId: string,
  appId: number
): Promise<SteamUserStat[] | null> {
  const apiKey = process.env.STEAM_API_KEY;
  if (!apiKey) return null;

  try {
    const res = await fetch(
      `https://api.steampowered.com/ISteamUserStats/GetUserStatsForGame/v2/?key=${apiKey}&steamid=${steamId}&appid=${appId}`,
      { next: { revalidate: USER_STATS_CACHE_SECONDS } }
    );
    const data = (await res.json()) as {
      playerstats?: {
        stats?: Array<{ name: string; value: number }>;
      };
    };

    const stats = data?.playerstats?.stats;
    if (!Array.isArray(stats)) return null;

    return stats.map((s) => ({
      name: s.name,
      value: s.value,
    }));
  } catch {
    return null;
  }
}

/* ═══════════════════════════════════════════════════════════════════════════
   GLOBAL STATS FOR GAME
   ═══════════════════════════════════════════════════════════════════════════ */

/** Global stat total */
export interface SteamGlobalStat {
  name: string;
  total: number;
}

const globalStatsCache = new Map<
  string,
  { data: SteamGlobalStat[]; expiresAt: number }
>();
const globalStatsInFlight = new Map<string, Promise<SteamGlobalStat[] | null>>();
const GLOBAL_STATS_CACHE_SECONDS = 3600; // 1 hour

/**
 * Fetches global aggregated stats for a game.
 * No API key required. Cached for 1 hour.
 * @param appId Steam App ID
 * @param statNames Array of stat names to fetch
 * @returns Array of global stats with totals
 */
export async function getSteamGlobalStatsForGame(
  appId: number,
  statNames: string[]
): Promise<SteamGlobalStat[] | null> {
  if (statNames.length === 0) return [];

  const cacheKey = `${appId}:${statNames.sort().join(",")}`;
  const cached = globalStatsCache.get(cacheKey);
  if (cached && isCacheValid(cached)) return cached.data;

  const existing = globalStatsInFlight.get(cacheKey);
  if (existing) return existing;

  const promise = fetchGlobalStatsForGame(appId, statNames);
  globalStatsInFlight.set(cacheKey, promise);
  try {
    const result = await promise;
    if (result !== null) {
      globalStatsCache.set(cacheKey, {
        data: result,
        expiresAt: Date.now() + GLOBAL_STATS_CACHE_SECONDS * 1000,
      });
    }
    return result;
  } finally {
    globalStatsInFlight.delete(cacheKey);
  }
}

async function fetchGlobalStatsForGame(
  appId: number,
  statNames: string[]
): Promise<SteamGlobalStat[] | null> {
  try {
    // Build URL with name[0]=..., name[1]=..., etc.
    const params = new URLSearchParams();
    params.set("appid", String(appId));
    params.set("count", String(statNames.length));
    statNames.forEach((name, i) => {
      params.set(`name[${i}]`, name);
    });

    const res = await fetch(
      `https://api.steampowered.com/ISteamUserStats/GetGlobalStatsForGame/v1/?${params.toString()}`,
      { next: { revalidate: GLOBAL_STATS_CACHE_SECONDS } }
    );
    const data = (await res.json()) as {
      response?: {
        globalstats?: Record<string, { total: string }>;
      };
    };

    const globalstats = data?.response?.globalstats;
    if (!globalstats) return null;

    return Object.entries(globalstats).map(([name, stat]) => ({
      name,
      total: parseInt(stat.total, 10) || 0,
    }));
  } catch {
    return null;
  }
}
