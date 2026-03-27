import { NextResponse, NextRequest } from "next/server";
import {
  getGameIdsByDeveloper,
  getGameIdsByPublisher,
  getGameIdsByGenres,
} from "@/lib/crud";
import { getSteamPlayerCount } from "@/lib/steam-api";
import { getSteamSpyPlaytime } from "@/lib/steamspy";
import type { SteamSpyPlaytime } from "@/lib/steamspy";

const WEIGHTS = {
  developer: 0.6,
  publisher: 0.3,
  genre: 0.1,
};

type WeightedValue = { value: number; weight: number };
type PlaytimeStats = { averageMinutes: number; medianMinutes: number };
type RawgPlatform = { platform?: { name?: string } };
type RawgGenre = { name?: string };
type RawgGame = {
  id: number;
  appid?: number;
  platforms?: RawgPlatform[];
  genres?: Array<RawgGenre | string>;
  developer?: string;
  publisher?: string;
  name?: string;
  released?: string;
  background_image?: string;
  [key: string]: unknown;
};
type RawgGameDetail = {
  developers?: Array<{ name?: string }>;
  publishers?: Array<{ name?: string }>;
  description_raw?: string;
};

function getRawgResults(value: unknown): RawgGame[] {
  if (!value || typeof value !== "object") return [];
  const results = (value as { results?: unknown }).results;
  return Array.isArray(results) ? (results as RawgGame[]) : [];
}

function splitList(value?: string): string[] {
  if (!value) return [];
  return value
    .split(",")
    .map((token) => token.trim())
    .filter(Boolean);
}

function computeWeightedStats(values: WeightedValue[]) {
  if (values.length === 0) return null;
  const totalWeight = values.reduce((sum, entry) => sum + entry.weight, 0);
  if (totalWeight <= 0) return null;
  const mean = values.reduce((sum, entry) => sum + entry.weight * entry.value, 0) / totalWeight;
  const variance =
    values.reduce((sum, entry) => sum + entry.weight * Math.pow(entry.value - mean, 2), 0) / totalWeight;
  return { mean, stdDev: Math.sqrt(variance) };
}

function computePlaytimeStats(values: { averageForever: number; medianForever: number }[]): PlaytimeStats {
  const validSamples = values.filter(
    (entry) => Number.isFinite(entry.averageForever) && Number.isFinite(entry.medianForever)
  );
  if (validSamples.length === 0) return { averageMinutes: 0, medianMinutes: 0 };
  const avgTotal = validSamples.reduce((sum, entry) => sum + entry.averageForever, 0);
  const medTotal = validSamples.reduce((sum, entry) => sum + entry.medianForever, 0);
  return {
    averageMinutes: Math.round(avgTotal / validSamples.length),
    medianMinutes: Math.round(medTotal / validSamples.length),
  };
}

function getConfidence(sampleSize: number): "low" | "medium" | "high" {
  if (sampleSize >= 25) return "high";
  if (sampleSize >= 10) return "medium";
  return "low";
}

export async function GET() {
  try {
    const key = process.env["RAWG_API_KEY"];
    if (!key) {
      return NextResponse.json({ error: "RAWG API key not configured" }, { status: 500 });
    }

    // Calculate date range (today to 40 days from now)
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const endDate = new Date(today);
    endDate.setDate(endDate.getDate() + 180);

    const todayStr = today.toISOString().split("T")[0];
    const endDateStr = endDate.toISOString().split("T")[0];

    const response = await fetch(
      `https://api.rawg.io/api/games?key=${key}&dates=${todayStr},${endDateStr}&ordering=-released&page_size=40`
    );

    if (!response.ok) {
      throw new Error(`RAWG API returned status ${response.status}`);
    }

    const data = (await response.json()) as Record<string, unknown>;
    
    // Filter to only include games available on PC
    const pcGames = getRawgResults(data).filter((game) =>
      game.platforms?.some((p) => p.platform?.name === "PC")
    );
    
    // Fetch developer and publisher info for each game
    const enrichedGames = await Promise.all(
      pcGames.map(async (game) => {
        try {
          const detailResponse = await fetch(
            `https://api.rawg.io/api/games/${game.id}?key=${key}`
          );

          if (detailResponse.ok) {
            const detailData = (await detailResponse.json()) as RawgGameDetail;
            return {
              ...game,
              developer:
                detailData.developers
                  ?.map((dev) => dev.name)
                  .filter((name): name is string => Boolean(name))
                  .join(", ") || "",
              publisher:
                detailData.publishers
                  ?.map((pub) => pub.name)
                  .filter((name): name is string => Boolean(name))
                  .join(", ") || "",
              descriptionRaw: detailData.description_raw || "",
            };
          }

          return game;
        } catch (error) {
          console.error(`Failed to fetch details for game ${game.id}:`, error);
          return game;
        }
      })
    );

    const predictedGames = await Promise.all(
      enrichedGames.map(async (game) => {
        const appId = Number(game.appid ?? game.id);
        if (!Number.isFinite(appId)) {
          return {
            ...game,
            predicted2WeekPeak: 0,
            predicted2WeekLower: 0,
            predicted2WeekUpper: 0,
            predicted2MonthAvg: 0,
            confidenceLevel: "low",
          };
        }

        const developers = splitList(game.developer);
        const publishers = splitList(game.publisher);
        const genres = (game.genres || [])
          .map((g) => (typeof g === "string" ? g : g?.name || ""))
          .map((g: string) => g.trim())
          .filter(Boolean);

        const developerIds = (
          await Promise.all(
            developers.map((dev) => getGameIdsByDeveloper(dev, appId))
          )
        ).flat();
        const publisherIds = (
          await Promise.all(
            publishers.map((pub) => getGameIdsByPublisher(pub, appId))
          )
        ).flat();
        const genreIds = await getGameIdsByGenres(genres, appId);

        const allIds = Array.from(new Set([...developerIds, ...publisherIds, ...genreIds]));
        if (allIds.length === 0) {
          return {
            ...game,
            predicted2WeekPeak: 0,
            predicted2WeekLower: 0,
            predicted2WeekUpper: 0,
            predicted2MonthAvg: 0,
            averagePlaytimeMinutes: 0,
            medianPlaytimeMinutes: 0,
            estimatedPlayerPeak: 0,
            confidenceLevel: "low",
          };
        }

        const counts = await Promise.all(
          allIds.map(async (id) => ({ id, count: await getSteamPlayerCount(id) }))
        );
        const countMap = new Map<number, number>();
        for (const entry of counts) {
          if (typeof entry.count === "number") {
            countMap.set(entry.id, entry.count);
          }
        }

        const developerCounts = developerIds
          .map((id) => countMap.get(id))
          .filter((value): value is number => typeof value === "number");
        const publisherCounts = publisherIds
          .map((id) => countMap.get(id))
          .filter((value): value is number => typeof value === "number");
        const genreCounts = genreIds
          .map((id) => countMap.get(id))
          .filter((value): value is number => typeof value === "number");

        const weightedValues: WeightedValue[] = [];
        if (developerCounts.length > 0) {
          const weight = WEIGHTS.developer / developerCounts.length;
          weightedValues.push(...developerCounts.map((value) => ({ value, weight })));
        }
        if (publisherCounts.length > 0) {
          const weight = WEIGHTS.publisher / publisherCounts.length;
          weightedValues.push(...publisherCounts.map((value) => ({ value, weight })));
        }
        if (genreCounts.length > 0) {
          const weight = WEIGHTS.genre / genreCounts.length;
          weightedValues.push(...genreCounts.map((value) => ({ value, weight })));
        }

        const stats = computeWeightedStats(weightedValues);
        if (!stats) {
          return {
            ...game,
            predicted2WeekPeak: 0,
            predicted2WeekLower: 0,
            predicted2WeekUpper: 0,
            predicted2MonthAvg: 0,
            averagePlaytimeMinutes: 0,
            medianPlaytimeMinutes: 0,
            estimatedPlayerPeak: 0,
            confidenceLevel: "low",
          };
        }

        const playtimeSamples = await Promise.all(
          allIds.slice(0, 8).map(async (id) => getSteamSpyPlaytime(id))
        );
        const playtimeStats = computePlaytimeStats(
          playtimeSamples
            .filter((sample): sample is SteamSpyPlaytime => sample !== null)
            .filter((sample) => sample.averageForever > 0 && sample.medianForever > 0)
        );

        const avg = Math.round(stats.mean);
        const rawRange = Math.round(stats.stdDev);
        const maxRange = avg > 0 ? Math.round(avg * 0.1) : 0;
        const range = avg > 0 ? Math.min(rawRange, maxRange) : 0;
        const lower = Math.max(0, avg - range);
        const upper = avg + range;
        const estimatedPlayerPeak =
          playtimeStats.averageMinutes > 0 && playtimeStats.medianMinutes > 0
            ? Math.round(avg * (playtimeStats.averageMinutes / playtimeStats.medianMinutes))
            : avg;
        const sampleSize = developerCounts.length + publisherCounts.length + genreCounts.length;

        return {
          ...game,
          predicted2WeekPeak: avg,
          predicted2WeekLower: lower,
          predicted2WeekUpper: upper,
          predicted2MonthAvg: avg,
          averagePlaytimeMinutes: playtimeStats.averageMinutes,
          medianPlaytimeMinutes: playtimeStats.medianMinutes,
          estimatedPlayerPeak,
          confidenceLevel: getConfidence(sampleSize),
        };
      })
    );
    
    return NextResponse.json({
      ...data,
      results: predictedGames,
      count: predictedGames.length,
    });
  } catch (e) {
    console.error("🎮 [GET /api/game/upcoming] Error:", e);
    return NextResponse.json({ error: "Failed to fetch upcoming games" }, { status: 500 });
  }
}
