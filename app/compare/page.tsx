import { getSession } from "@/lib/session";
import { getSteamOwnedGames, getSteamFriendList } from "@/lib/steam-api";
import { getGenresForGames } from "@/lib/crud";
import type { GenreCount } from "@/lib/crud";
import ComparePageClient from "./ComparePageClient";

const MAX_FRIENDS = 15;

async function fetchYourLibraryGenreDist(steamId: string): Promise<GenreCount[]> {
  try {
    const owned = await getSteamOwnedGames(steamId);
    if (!owned?.length) return [];
    const genresMap = await getGenresForGames(owned.map((g) => g.appid));
    const counts = new Map<string, number>();
    for (const g of owned) {
      const genres = genresMap.get(g.appid);
      if (!genres?.length) continue;
      for (const genre of genres) {
        const key = genre.trim() || "Unknown";
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .map(([genre, count]) => ({ genre, count }))
      .filter((g) => g.genre && g.count > 0)
      .sort((a, b) => b.count - a.count);
  } catch {
    return [];
  }
}

async function fetchFriendsGenre(steamId: string): Promise<GenreCount[]> {
  try {
    const friends = await getSteamFriendList(steamId);
    const friendIds = friends?.map((f) => f.steamid) ?? [];
    if (friendIds.length === 0) return [];

    const friendLibraries = await Promise.all(
      friendIds.slice(0, MAX_FRIENDS).map((fid) => getSteamOwnedGames(fid))
    );

    const allAppIds = new Set<number>();
    const appIdToCount = new Map<number, number>();
    for (const lib of friendLibraries) {
      if (!lib) continue;
      for (const g of lib) {
        allAppIds.add(g.appid);
        appIdToCount.set(g.appid, (appIdToCount.get(g.appid) ?? 0) + 1);
      }
    }

    const appIds = Array.from(allAppIds);
    const genresMap = await getGenresForGames(appIds);
    const countByGenre = new Map<string, number>();
    for (const appId of appIds) {
      const genres = genresMap.get(appId);
      const count = appIdToCount.get(appId) ?? 0;
      if (!genres?.length || count <= 0) continue;
      for (const genre of genres) {
        const key = genre.trim() || "Unknown";
        countByGenre.set(key, (countByGenre.get(key) ?? 0) + count);
      }
    }

    return Array.from(countByGenre.entries())
      .map(([genre, count]) => ({ genre, count }))
      .filter((e) => e.genre && e.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 12);
  } catch {
    return [];
  }
}

export default async function ComparePage() {
  const session = await getSession();
  const steamId = session?.steamId ?? null;

  if (!steamId) {
    return (
      <ComparePageClient
        isLoggedIn={false}
        initialYourLibGenre={[]}
        initialFriendsGenre={[]}
      />
    );
  }

  const [yourLibGenre, friendsGenre] = await Promise.all([
    fetchYourLibraryGenreDist(steamId),
    fetchFriendsGenre(steamId),
  ]);

  return (
    <ComparePageClient
      isLoggedIn={true}
      initialYourLibGenre={yourLibGenre}
      initialFriendsGenre={friendsGenre}
    />
  );
}
