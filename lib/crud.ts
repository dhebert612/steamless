import { FilterOptions } from "@/app/components/browse/Filter";
import { prisma } from "./prisma";
import type { User, Game, CommentGame, ReviewGame, Prisma } from "@prisma/client";
import type { EmojiType } from "@/lib/emojiConfig";

export async function getGameFromDb(id: number): Promise<(Game & { reviewGame: { review: boolean }[] }) | null> {
  try {
    return await prisma.game.findUnique({
      where: { id },
      include: { reviewGame: { select: { review: true } } },
    });
  } catch (e) {
    console.error("getGameFromDb failed:", e);
    return null;
  }
}

export async function getGames(page: number, total: number, searchQuery?: string, filters?: FilterOptions, sortBy?: string): Promise<Game[]> {
  const pageNumber = Number.isFinite(page) ? Math.max(1, Math.floor(page)) : 1;
  const pageSize = Number.isFinite(total) ? Math.max(1, Math.floor(total)) : 10;

   // Build the where clause with filters
  const whereConditions: object[] = [];

  // Search query - search in name
  if (searchQuery && searchQuery.trim()) {
    whereConditions.push({
      name: { contains: searchQuery.trim() },
    });
  }

  // Genre filter - include games that contain ANY of the genres
  if (filters?.genres && filters.genres.length > 0) {
    whereConditions.push({
      OR: filters.genres.map((genre) => ({ genres: { contains: genre } })),
    });
  }

  // Tags/Categories filter - include games that contain ANY of the tags
  if (filters?.tags && filters.tags.length > 0) {
    whereConditions.push({
      OR: filters.tags.map((tag) => ({ categories: { contains: tag } })),
    });
  }

  // Price range filter
  if (filters?.priceRange) {
    whereConditions.push({
      price: {
        gte: filters.priceRange.min,
        lte: filters.priceRange.max,
      },
    });
  }

  // Combine all conditions with AND
  const where = whereConditions.length > 0 ? { AND: whereConditions } : {};

  // Build the orderBy clause based on sortBy parameter
  let orderBy: Prisma.GameOrderByWithRelationInput = { id: "asc" };
  sortBy = sortBy?.trim().toLowerCase();
  switch (sortBy) {
    case "name_asc":
      orderBy = { name: "asc" };
      break;
    case "name_desc":
      orderBy = { name: "desc" };
      break;
    case "price_asc":
      orderBy = { price: "asc" };
      break;
    case "price_desc":
      orderBy = { price: "desc" };
      break;
    case "release_asc":
      orderBy = { releaseDate: "asc" };
      break;
    case "release_desc":
      orderBy = { releaseDate: "desc" };
      break;
    case "relevance":
    default:
      orderBy = { id: "asc" };
      break;
  }


  const games = await prisma.game.findMany({
    where,
    skip: (pageNumber - 1) * pageSize,
    take: pageSize,
    orderBy,
  });

  return games;
}


/** Find games that share genre, category, developer, or publisher. Excludes the current game. Returns full metadata for relevance scoring. */
export async function getSimilarGamesFromDb(
  excludeId: number,
  genres: string[],
  categories: string[],
  publisher?: string,
  developers?: string[],
  limit = 50
): Promise<Pick<Game, "id" | "name" | "genres" | "categories" | "publisher" | "developers">[]> {
  const orConditions: object[] = [];
  if (genres.length > 0) {
    orConditions.push(...genres.map((g) => ({ genres: { contains: g } })));
  }
  if (categories.length > 0) {
    orConditions.push(...categories.map((c) => ({ categories: { contains: c } })));
  }
  if (publisher?.trim()) {
    orConditions.push({ publisher: { contains: publisher.trim() } });
  }
  if (developers && developers.length > 0) {
    orConditions.push(...developers.map((d) => ({ developers: { contains: d } })));
  }
  if (orConditions.length === 0) return [];

  try {
    const games = await prisma.game.findMany({
      where: {
        id: { not: excludeId },
        OR: orConditions,
      },
      select: { id: true, name: true, genres: true, categories: true, publisher: true, developers: true },
      take: limit,
    });
    return games;
  } catch (e) {
    console.error("getSimilarGamesFromDb failed:", e);
    return [];
  }
}

export async function getGamesByName(name: string): Promise<Game[]> {
  return prisma.game.findMany({
    where: {
      name: { contains: name }
    },
    take: 10
  });
}

function isPrismaKnownError(e: unknown): e is { code: string } {
  return e !== null && typeof e === "object" && "code" in e && typeof (e as { code: unknown }).code === "string";
}

export async function createUser(username: string, steamId?: string | null, profilePicture?: string | null): Promise<User | null> {
  try {
    const user = await prisma.user.create({
      data: {
        username,
        steamId: steamId ?? "",
        profilePicture: profilePicture ?? "",
      },
    });
    return user;
  } catch (e) {
    if (isPrismaKnownError(e) && e.code === "P2002") {
      console.log("There is a unique constraint violation, a new user cannot be created with this username");
      return null;
    }
    throw e;
  }
}

export async function getUser(username: string): Promise<User | null> {
  const user = await prisma.user.findUnique({
    where: { username },
  });
  return user;
}

export async function getUserById(id: number): Promise<User | null> {
  return prisma.user.findUnique({ where: { id } });
}

/** Returns a map of steamId → userId for any steam IDs that have a Steamless account. */
export async function getUserIdsBySteamIds(steamIds: string[]): Promise<Map<string, number>> {
  if (steamIds.length === 0) return new Map();
  const users = await prisma.user.findMany({
    where: { steamId: { in: steamIds } },
    select: { id: true, steamId: true },
  });
  const map = new Map<string, number>();
  for (const u of users) {
    if (u.steamId) map.set(u.steamId, u.id);
  }
  return map;
}

export async function updateUserProfile(
  id: number,
  data: { bio?: string; username?: string }
): Promise<User | null> {
  return prisma.user.update({ where: { id }, data });
}

export async function updateUserAvatar(
  id: number,
  profilePicture: string
): Promise<User | null> {
  return prisma.user.update({
    where: { id },
    data: { profilePicture },
  });
}

export async function createComment(comment: string, userId: number, gameId: number): Promise<void>{
    await prisma.commentGame.create({
        data: {
            comment: comment,
            UserId: userId,
            GameId: gameId
        }
    });
}

export async function deleteComment(commentId: number): Promise<void> {
    await prisma.commentGame.delete({
         where: {
            id: commentId
        }
    });
}

export async function deleteCommentByUserId(userId: number): Promise<void>{
    await prisma.commentGame.deleteMany({
        where: {
            UserId: userId
        }
    });
}

export async function getCommentById(commentId: number): Promise<CommentGame | null> {
    const comment = await prisma.commentGame.findUnique({
        where: {
            id: commentId
        }
    });
    return comment;
}

export async function getCommentByUserId(
    userId: number
): Promise<(CommentGame & { Game: { id: number; name: string } })[]> {
    const commentsUser = await prisma.commentGame.findMany({
        where: {
            UserId: userId
        },
        include: {
            Game: {
                select: {
                    id: true,
                    name: true
                }
            }
        }
    });

    return commentsUser;
}

export async function getComments(): Promise<CommentGame[]> {
    const comments = await prisma.commentGame.findMany();

    return comments;
}

export async function getCommentByGameId(gameId: number) {
    const commentsGame = await prisma.commentGame.findMany({
        where: {
            GameId: gameId
        },
        include: {
            User: {
                select: {
                    id: true,
                    username: true,
                    profilePicture: true
                }
            }
        }
    })

    return commentsGame;
}

export async function updateComment(commentId: number, newComment: string, userId: number): Promise<CommentGame | null> {
    // Only update if the comment belongs to the user
    const existing = await prisma.commentGame.findUnique({
        where: { id: commentId }
    });

    if (!existing || existing.UserId !== userId) {
        return null;
    }

    const updated = await prisma.commentGame.update({
        where: { id: commentId },
        data: { comment: newComment }
    });

    return updated;
}

export async function createReview(review: boolean, userId: number, gameId: number): Promise<void>{
    await prisma.reviewGame.create({
        data: {
            review: review,
            UserId: userId,
            GameId: gameId
        }
    });
}

export async function getReviews(): Promise<ReviewGame[]> {
    const reviews = await prisma.reviewGame.findMany();
    return reviews;
}

export async function getReviewByUserId(
    userId: number
): Promise<(ReviewGame & { Game: { id: number; name: string } })[]> {
    const reviewByUser = await prisma.reviewGame.findMany({
        where: {
            UserId: userId
        },
        include: {
            Game: {
                select: {
                    id: true,
                    name: true
                }
            }
        }
    });
    return reviewByUser;
}

export async function getReviewByUserAndGame(userId: number, gameId: number): Promise<ReviewGame | null> {
    const existingReview = await prisma.reviewGame.findFirst({
        where: {
            UserId: userId,
            GameId: gameId
        }
    });
    return existingReview;
}

export async function getReviewByGameId(gameId: number): Promise<ReviewGame[]> {
    const reviewByUser = await prisma.reviewGame.findMany({
        where: {
            GameId: gameId
        }
    });
    return reviewByUser;
}

export async function updateReview(review: boolean, userId: number, reviewId: number): Promise<void> {
    const exists = await prisma.reviewGame.findUnique({
        where: {
           id: reviewId
        }
    });

    if (!exists || exists.UserId !== userId) {
        return;
    }

    await prisma.reviewGame.update({
        where: { id: reviewId },
        data: { review: review }
    });
}

export async function getTopReviewedGame(): Promise<Game | null> {
  const result = await prisma.$queryRaw<Array<{ GameId: number }>>`
    SELECT TOP 1 GameId
    FROM ReviewGame
    GROUP BY GameId
    ORDER BY SUM(CAST(review AS INT)) DESC, (SELECT name FROM Game WHERE id = GameId) ASC
  `;

  if (result.length === 0) {
    return null;
  }

  const topGame = await prisma.game.findUnique({
    where: { id: result[0].GameId }
  });

  return topGame;
}

export async function upsertReview(review: boolean, userId: number, gameId: number): Promise<{ created: boolean; reviewId: number }> {
    // Check if review already exists
    const existingReview = await getReviewByUserAndGame(userId, gameId);

    if (existingReview) {
        // Update existing review
        await prisma.reviewGame.update({
            where: { id: existingReview.id },
            data: { review: review }
        });
        return { created: false, reviewId: existingReview.id };
    } else {
        // Create new review
        const newReview = await prisma.reviewGame.create({
            data: {
                review: review,
                UserId: userId,
                GameId: gameId
            }
        });
        return { created: true, reviewId: newReview.id };
    }
}
// ============ Trending Functions ============

export interface TrendingGame {
  id: number;
  name: string;
  price: number;
  releaseDate: Date;
  reviewCount?: number;
  positiveReviews?: number;
  commentCount?: number;
}

/** Get games with the most total activity (reviews + comments) */
export async function getMostActiveGames(limit = 6): Promise<TrendingGame[]> {
  const result = await prisma.$queryRawUnsafe<Array<{ id: number; name: string; price: number; releaseDate: Date }>>(
    `SELECT TOP ${limit} g.id, g.name, g.price, g.releaseDate,
      COALESCE(r.reviewCount, 0) + COALESCE(c.commentCount, 0) AS activity
    FROM Game g
    LEFT JOIN (
      SELECT GameId, COUNT(*) AS reviewCount
      FROM ReviewGame
      GROUP BY GameId
    ) r ON r.GameId = g.id
    LEFT JOIN (
      SELECT GameId, COUNT(*) AS commentCount
      FROM CommentGame
      GROUP BY GameId
    ) c ON c.GameId = g.id
    ORDER BY activity DESC, g.name ASC`
  );

  return result.map(r => ({
    id: r.id,
    name: r.name,
    price: Number(r.price),
    releaseDate: r.releaseDate
  }));
}

/** Get games with the most comments */
export async function getMostDiscussedGames(limit = 6): Promise<TrendingGame[]> {
  const result = await prisma.$queryRawUnsafe<Array<{ id: number; name: string; price: number; releaseDate: Date; commentCount: number }>>(
    `SELECT TOP ${limit} g.id, g.name, g.price, g.releaseDate, COUNT(c.id) AS commentCount
    FROM Game g
    INNER JOIN CommentGame c ON c.GameId = g.id
    GROUP BY g.id, g.name, g.price, g.releaseDate
    ORDER BY commentCount DESC`
  );

  return result.map(r => ({
    id: r.id,
    name: r.name,
    price: Number(r.price),
    releaseDate: r.releaseDate,
    commentCount: Number(r.commentCount)
  }));
}

/** Get games with the best review ratio (most positive reviews) */
export async function getBestReviewedGames(limit = 6): Promise<TrendingGame[]> {
  const result = await prisma.$queryRawUnsafe<Array<{ id: number; name: string; price: number; releaseDate: Date; positiveReviews: number; reviewCount: number }>>(
    `SELECT TOP ${limit} g.id, g.name, g.price, g.releaseDate,
      SUM(CAST(r.review AS INT)) AS positiveReviews,
      COUNT(r.id) AS reviewCount
    FROM Game g
    INNER JOIN ReviewGame r ON r.GameId = g.id
    GROUP BY g.id, g.name, g.price, g.releaseDate
    HAVING COUNT(r.id) >= 1
    ORDER BY positiveReviews DESC, reviewCount DESC`
  );

  return result.map(r => ({
    id: r.id,
    name: r.name,
    price: Number(r.price),
    releaseDate: r.releaseDate,
    positiveReviews: Number(r.positiveReviews),
    reviewCount: Number(r.reviewCount)
  }));
}

/** Get most recently released games */
export async function getNewReleases(limit = 6): Promise<TrendingGame[]> {
  const games = await prisma.game.findMany({
    orderBy: { releaseDate: 'desc' },
    take: limit,
    select: { id: true, name: true, price: true, releaseDate: true }
  });

  return games.map(g => ({
    id: g.id,
    name: g.name,
    price: Number(g.price),
    releaseDate: g.releaseDate
  }));
}

/** Get lowest priced games (budget picks) */
export async function getBudgetPicks(limit = 6): Promise<TrendingGame[]> {
  const games = await prisma.game.findMany({
    where: { price: { gt: 0 } },
    orderBy: { price: 'asc' },
    take: limit,
    select: { id: true, name: true, price: true, releaseDate: true }
  });

  return games.map(g => ({
    id: g.id,
    name: g.name,
    price: Number(g.price),
    releaseDate: g.releaseDate
  }));
}

/** Get all trending data in one call */
export async function getAllTrendingData(): Promise<{
  mostActive: TrendingGame[];
  mostDiscussed: TrendingGame[];
  bestReviewed: TrendingGame[];
  newReleases: TrendingGame[];
  budgetPicks: TrendingGame[];
}> {
  const [mostActive, mostDiscussed, bestReviewed, newReleases, budgetPicks] = await Promise.all([
    getMostActiveGames(6),
    getMostDiscussedGames(6),
    getBestReviewedGames(6),
    getNewReleases(6),
    getBudgetPicks(6)
  ]);

  return { mostActive, mostDiscussed, bestReviewed, newReleases, budgetPicks };
}

export async function deleteReviewById(reviewId: number, userId: number): Promise<boolean> {
  const exists = await prisma.reviewGame.findUnique({ where: { id: reviewId } });
  if (!exists || exists.UserId !== userId) {
    return false;
  }
  await prisma.reviewGame.delete({ where: { id: reviewId } });
  return true;
}

// ============= REACTIONS =============

export interface ReactionData {
  emoji: EmojiType;
  count: number;
  userReacted: boolean;
}

export interface ReactionWithUser {
  id: number;
  emoji: string;
  UserId: number;
  User: { id: number; username: string };
}

/** Add a reaction */
export async function addReaction(
  userId: number,
  emoji: EmojiType,
  target: { commentId?: number; gameId?: number; profileUserId?: number }
): Promise<{ id: number } | null> {
  try {
    const reaction = await prisma.reaction.create({
      data: {
        emoji,
        UserId: userId,
        CommentId: target.commentId ?? null,
        GameId: target.gameId ?? null,
        ProfileUserId: target.profileUserId ?? null,
      },
    });
    return { id: reaction.id };
  } catch (e) {
    // Unique constraint violation - user already reacted with this emoji
    if (isPrismaKnownError(e) && e.code === "P2002") {
      return null;
    }
    throw e;
  }
}

/** Remove a reaction */
export async function removeReaction(
  userId: number,
  emoji: EmojiType,
  target: { commentId?: number; gameId?: number; profileUserId?: number }
): Promise<boolean> {
  try {
    if (target.commentId) {
      await prisma.reaction.deleteMany({
        where: { UserId: userId, emoji, CommentId: target.commentId },
      });
    } else if (target.gameId) {
      await prisma.reaction.deleteMany({
        where: { UserId: userId, emoji, GameId: target.gameId },
      });
    } else if (target.profileUserId) {
      await prisma.reaction.deleteMany({
        where: { UserId: userId, emoji, ProfileUserId: target.profileUserId },
      });
    }
    return true;
  } catch {
    return false;
  }
}

/** Get reactions for a comment */
export async function getReactionsForComment(
  commentId: number,
  currentUserId?: number
): Promise<ReactionData[]> {
  const reactions = await prisma.reaction.findMany({
    where: { CommentId: commentId },
    select: { emoji: true, UserId: true },
  });

  return aggregateReactions(reactions, currentUserId);
}

/** Get reactions for a game */
export async function getReactionsForGame(
  gameId: number,
  currentUserId?: number
): Promise<ReactionData[]> {
  const reactions = await prisma.reaction.findMany({
    where: { GameId: gameId },
    select: { emoji: true, UserId: true },
  });

  return aggregateReactions(reactions, currentUserId);
}

/** Get reactions for a user profile */
export async function getReactionsForProfile(
  profileUserId: number,
  currentUserId?: number
): Promise<ReactionData[]> {
  const reactions = await prisma.reaction.findMany({
    where: { ProfileUserId: profileUserId },
    select: { emoji: true, UserId: true },
  });

  return aggregateReactions(reactions, currentUserId);
}

/** Helper to aggregate reactions into counts */
function aggregateReactions(
  reactions: { emoji: string; UserId: number }[],
  currentUserId?: number
): ReactionData[] {
  const emojiMap = new Map<string, { count: number; userReacted: boolean }>();

  for (const r of reactions) {
    const existing = emojiMap.get(r.emoji) ?? { count: 0, userReacted: false };
    existing.count++;
    if (currentUserId && r.UserId === currentUserId) {
      existing.userReacted = true;
    }
    emojiMap.set(r.emoji, existing);
  }

  return Array.from(emojiMap.entries()).map(([emoji, data]) => ({
    emoji: emoji as EmojiType,
    count: data.count,
    userReacted: data.userReacted,
  }));
}

// ============= GENRE DISTRIBUTION (Compare page) =============

/** Genre count for catalog distribution chart */
export interface GenreCount {
  genre: string;
  count: number;
}

function parseGenres(value: string): string[] {
  const trimmed = value?.trim();
  if (!trimmed) return [];
  try {
    const parsed = JSON.parse(trimmed) as unknown;
    return Array.isArray(parsed) ? parsed.map((s) => String(s).trim()) : [];
  } catch {
    return trimmed.split(",").map((s) => s.trim()).filter(Boolean);
  }
}

function parseStringList(value: string): string[] {
  return parseGenres(value);
}

function normalizeToken(value: string): string {
  return value.trim().toLowerCase();
}

export async function getGameIdsByDeveloper(
  developer: string,
  excludeId?: number,
  limit = 50
): Promise<number[]> {
  const trimmed = developer?.trim();
  if (!trimmed) return [];
  const games = await prisma.game.findMany({
    where: {
      ...(excludeId ? { id: { not: excludeId } } : {}),
      developers: { contains: trimmed },
    },
    select: { id: true, developers: true },
    take: limit,
  });

  const target = normalizeToken(trimmed);
  return games
    .filter((g) =>
      parseStringList(g.developers)
        .map(normalizeToken)
        .includes(target)
    )
    .map((g) => g.id);
}

export async function getGameIdsByPublisher(
  publisher: string,
  excludeId?: number,
  limit = 50
): Promise<number[]> {
  const trimmed = publisher?.trim();
  if (!trimmed) return [];
  const games = await prisma.game.findMany({
    where: {
      ...(excludeId ? { id: { not: excludeId } } : {}),
      publisher: { contains: trimmed },
    },
    select: { id: true, publisher: true },
    take: limit,
  });

  const target = normalizeToken(trimmed);
  return games
    .filter((g) =>
      parseStringList(g.publisher)
        .map(normalizeToken)
        .includes(target)
    )
    .map((g) => g.id);
}

export async function getGameIdsByGenres(
  genres: string[],
  excludeId?: number,
  limit = 80
): Promise<number[]> {
  const cleaned = genres.map((g) => g.trim()).filter(Boolean);
  if (cleaned.length === 0) return [];

  const games = await prisma.game.findMany({
    where: {
      ...(excludeId ? { id: { not: excludeId } } : {}),
      OR: cleaned.map((genre) => ({ genres: { contains: genre } })),
    },
    select: { id: true, genres: true },
    take: limit,
  });

  const targetSet = new Set(cleaned.map(normalizeToken));
  return games
    .filter((g) =>
      parseGenres(g.genres)
        .map(normalizeToken)
        .some((genre) => targetSet.has(genre))
    )
    .map((g) => g.id);
}

export async function getGenreDistribution(): Promise<GenreCount[]> {
  const games = await prisma.game.findMany({ select: { genres: true } });

  const counts = new Map<string, number>();
  for (const game of games) {
    for (const genre of parseGenres(game.genres)) {
      if (genre) counts.set(genre, (counts.get(genre) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([genre, count]) => ({ genre, count }));
}

/** Returns genres for each game id. Games not in DB are omitted. */
export async function getGenresForGames(
  appIds: number[]
): Promise<Map<number, string[]>> {
  if (appIds.length === 0) return new Map();
  const ids = [...new Set(appIds)];
  const games = await prisma.game.findMany({
    where: { id: { in: ids } },
    select: { id: true, genres: true },
  });
  const map = new Map<number, string[]>();
  for (const g of games) {
    const genres = parseGenres(g.genres).filter(Boolean);
    if (genres.length > 0) map.set(g.id, genres);
  }
  return map;
}

/** Genres + Steam feature categories per game (for overlap scoring). */
export async function getGenresAndCategoriesForGames(
  appIds: number[]
): Promise<Map<number, { genres: string[]; categories: string[] }>> {
  if (appIds.length === 0) return new Map();
  const ids = [...new Set(appIds)];
  const games = await prisma.game.findMany({
    where: { id: { in: ids } },
    select: { id: true, genres: true, categories: true },
  });
  const map = new Map<number, { genres: string[]; categories: string[] }>();
  for (const g of games) {
    map.set(g.id, {
      genres: parseGenres(g.genres).filter(Boolean),
      categories: parseGenres(g.categories).filter(Boolean),
    });
  }
  return map;
}

// ============= QUIZ ANSWERS (Recommendation Engine) =============

/**
 * Upserts the user's recommendation quiz answers.
 * One quiz per user — retaking the quiz overwrites previous answers.
 * Genres are stored as a JSON array string to match Game.genres format.
 */
export async function upsertQuizAnswer(
  userId: number,
  data: { genres: string[]; priceRange: string; playStyle: string; sessionLength: string }
) {
  const dbData = {
    genres: JSON.stringify(data.genres),
    priceRange: data.priceRange,
    playStyle: data.playStyle,
    sessionLength: data.sessionLength,
  };

  return prisma.quizAnswer.upsert({
    where: { UserId: userId },
    create: { UserId: userId, ...dbData },
    update: dbData,
  });
}

/**
 * Retrieves the user's quiz answers, or null if they haven't taken the quiz.
 * Parses the genres JSON string back into a string[] using the existing parseGenres helper.
 */
export async function getQuizAnswer(
  userId: number
): Promise<{ genres: string[]; priceRange: string; playStyle: string; sessionLength: string } | null> {
  const row = await prisma.quizAnswer.findUnique({ where: { UserId: userId } });
  if (!row) return null;
  return {
    genres: parseGenres(row.genres),
    priceRange: row.priceRange,
    playStyle: row.playStyle,
    sessionLength: row.sessionLength,
  };
}

/**
 * Fetches all game-targeted reactions a user has made.
 * Used by the recommendation engine to determine which games the user
 * has positively or negatively reacted to (activity signal).
 * Only returns reactions on games (not comments or profiles).
 */
export async function getGameReactionsByUserId(
  userId: number
): Promise<{ GameId: number; emoji: string }[]> {
  const reactions = await prisma.reaction.findMany({
    where: { UserId: userId, GameId: { not: null } },
    select: { GameId: true, emoji: true },
  });
  return reactions.filter(
    (r): r is { GameId: number; emoji: string } => r.GameId !== null
  );
}

/**
 * Fetches all games with the fields needed for recommendation scoring.
 * At 20 games this loads everything; at scale, the recommender can
 * add genre-based WHERE clauses to pre-filter candidates.
 */
export async function getAllGamesForScoring() {
  return prisma.game.findMany({
    select: {
      id: true,
      name: true,
      genres: true,
      categories: true,
      publisher: true,
      developers: true,
      price: true,
      description: true,
    },
  });
}

/**
 * Fetches candidate games pre-filtered by the user's top tags.
 * Instead of loading all 122K games, this uses WHERE clauses to
 * return only games matching at least one of the user's preferred
 * genres/categories/developers — typically ~1-3K candidates.
 *
 * Follows the same pattern as getSimilarGamesFromDb (lines 100-137).
 */
export async function getCandidateGames(params: {
  genres: string[];
  categories?: string[];
  developers?: string[];
  priceMax?: number;
  excludeIds?: number[];
  limit?: number;
}) {
  const { genres, categories, developers, priceMax, excludeIds, limit = 2000 } = params;

  // Build OR conditions for tag matching (same pattern as getSimilarGamesFromDb)
  const orConditions: object[] = [];
  for (const g of genres) {
    orConditions.push({ genres: { contains: g } });
  }
  if (categories && categories.length > 0) {
    for (const c of categories) {
      orConditions.push({ categories: { contains: c } });
    }
  }
  if (developers && developers.length > 0) {
    for (const d of developers) {
      orConditions.push({ developers: { contains: d } });
    }
  }

  if (orConditions.length === 0) return [];

  // Build AND conditions
  const andConditions: object[] = [{ OR: orConditions }];
  if (priceMax !== undefined) {
    andConditions.push({ price: { lte: priceMax } });
  }
  if (excludeIds && excludeIds.length > 0) {
    andConditions.push({ id: { notIn: excludeIds } });
  }

  try {
    return await prisma.game.findMany({
      where: { AND: andConditions },
      select: {
        id: true,
        name: true,
        genres: true,
        categories: true,
        publisher: true,
        developers: true,
        price: true,
        description: true,
      },
      take: limit,
    });
  } catch (e) {
    console.error("getCandidateGames failed:", e);
    return [];
  }
}

// ============= FEED =============

export type FeedItem =
  | { type: "reaction"; id: number; userId: number; username: string; profilePicture: string | null; emoji: string; gameId: number | null; gameName: string | null; commentId: number | null; createdAt: Date; }
  | { type: "comment"; id: number; userId: number; username: string; profilePicture: string | null; comment: string; gameId: number; gameName: string; createdAt: Date; }
  | { type: "review"; id: number; userId: number; username: string; profilePicture: string | null; review: boolean; gameId: number; gameName: string; createdAt: Date; };

export async function getFeed(friendIds: number[], page: number, total: number): Promise<{ items: FeedItem[]; hasMore: boolean }> {
  if (friendIds.length === 0) return { items: [], hasMore: false };

  const skip = (page - 1) * total;
  const take = total + 1; // +1 to check if there are more items

  // Build comma-separated list for SQL IN clause
  const friendIdList = friendIds.join(",");

  // Use UNION ALL with ORDER BY and OFFSET/FETCH to do pagination in SQL
  const result = await prisma.$queryRawUnsafe<Array<{
    type: string;
    id: number;
    userId: number;
    username: string;
    profilePicture: string | null;
    emoji: string | null;
    comment: string | null;
    review: number | null;
    gameId: number | null;
    gameName: string | null;
    commentId: number | null;
    createdAt: Date;
  }>>(
    `SELECT * FROM (
      SELECT 
        'reaction' AS type,
        r.id,
        r.UserId AS userId,
        u.username,
        u.profilePicture,
        r.emoji,
        NULL AS comment,
        NULL AS review,
        r.GameId AS gameId,
        g.name AS gameName,
        r.CommentId AS commentId,
        r.createdAt
      FROM Reaction r
      INNER JOIN [User] u ON u.id = r.UserId
      LEFT JOIN Game g ON g.id = r.GameId
      WHERE r.UserId IN (${friendIdList})

      UNION ALL

      SELECT 
        'comment' AS type,
        c.id,
        c.UserId AS userId,
        u.username,
        u.profilePicture,
        NULL AS emoji,
        c.comment,
        NULL AS review,
        c.GameId AS gameId,
        g.name AS gameName,
        NULL AS commentId,
        c.createdAt
      FROM CommentGame c
      INNER JOIN [User] u ON u.id = c.UserId
      INNER JOIN Game g ON g.id = c.GameId
      WHERE c.UserId IN (${friendIdList})

      UNION ALL

      SELECT 
        'review' AS type,
        rv.id,
        rv.UserId AS userId,
        u.username,
        u.profilePicture,
        NULL AS emoji,
        NULL AS comment,
        CAST(rv.review AS INT) AS review,
        rv.GameId AS gameId,
        g.name AS gameName,
        NULL AS commentId,
        rv.createdAt
      FROM ReviewGame rv
      INNER JOIN [User] u ON u.id = rv.UserId
      INNER JOIN Game g ON g.id = rv.GameId
      WHERE rv.UserId IN (${friendIdList})
    ) AS feed
    ORDER BY createdAt DESC
    OFFSET ${skip} ROWS FETCH NEXT ${take} ROWS ONLY`
  );

  const hasMore = result.length > total;
  const items: FeedItem[] = result.slice(0, total).map((r) => {
    if (r.type === "reaction") {
      return {
        type: "reaction" as const,
        id: r.id,
        userId: r.userId,
        username: r.username,
        profilePicture: r.profilePicture,
        emoji: r.emoji!,
        gameId: r.gameId,
        gameName: r.gameName,
        commentId: r.commentId,
        createdAt: r.createdAt,
      };
    } else if (r.type === "comment") {
      return {
        type: "comment" as const,
        id: r.id,
        userId: r.userId,
        username: r.username,
        profilePicture: r.profilePicture,
        comment: r.comment!,
        gameId: r.gameId!,
        gameName: r.gameName!,
        createdAt: r.createdAt,
      };
    } else {
      return {
        type: "review" as const,
        id: r.id,
        userId: r.userId,
        username: r.username,
        profilePicture: r.profilePicture,
        review: r.review === 1,
        gameId: r.gameId!,
        gameName: r.gameName!,
        createdAt: r.createdAt,
      };
    }
  });

  return { items, hasMore };
}