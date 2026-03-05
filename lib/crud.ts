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
  const result = await prisma.$queryRawUnsafe<Array<{ GameId: number; activity: number }>>(
    `SELECT TOP ${limit} g.id AS GameId,
      (SELECT COUNT(*) FROM ReviewGame r WHERE r.GameId = g.id) +
      (SELECT COUNT(*) FROM CommentGame c WHERE c.GameId = g.id) AS activity
    FROM Game g
    ORDER BY activity DESC, g.name ASC`
  );

  if (result.length === 0) return [];

  const games = await prisma.game.findMany({
    where: { id: { in: result.map(r => r.GameId) } },
    select: { id: true, name: true, price: true, releaseDate: true }
  });

  return result.map(r => {
    const game = games.find(g => g.id === r.GameId);
    return game ? {
      id: game.id,
      name: game.name,
      price: Number(game.price),
      releaseDate: game.releaseDate
    } : null;
  }).filter((g): g is TrendingGame => g !== null);
}

/** Get games with the most comments */
export async function getMostDiscussedGames(limit = 6): Promise<TrendingGame[]> {
  const result = await prisma.$queryRawUnsafe<Array<{ GameId: number; commentCount: number }>>(
    `SELECT TOP ${limit} GameId, COUNT(*) AS commentCount
    FROM CommentGame
    GROUP BY GameId
    ORDER BY commentCount DESC`
  );

  if (result.length === 0) return [];

  const games = await prisma.game.findMany({
    where: { id: { in: result.map(r => r.GameId) } },
    select: { id: true, name: true, price: true, releaseDate: true }
  });

  return result.map(r => {
    const game = games.find(g => g.id === r.GameId);
    if (!game) return null;
    return {
      id: game.id,
      name: game.name,
      price: Number(game.price),
      releaseDate: game.releaseDate,
      commentCount: Number(r.commentCount)
    } as TrendingGame;
  }).filter((g): g is TrendingGame => g !== null);
}

/** Get games with the best review ratio (most positive reviews) */
export async function getBestReviewedGames(limit = 6): Promise<TrendingGame[]> {
  const result = await prisma.$queryRawUnsafe<Array<{ GameId: number; positiveReviews: number; reviewCount: number }>>(
    `SELECT TOP ${limit} GameId,
      SUM(CAST(review AS INT)) AS positiveReviews,
      COUNT(*) AS reviewCount
    FROM ReviewGame
    GROUP BY GameId
    HAVING COUNT(*) >= 1
    ORDER BY positiveReviews DESC, reviewCount DESC`
  );

  if (result.length === 0) return [];

  const games = await prisma.game.findMany({
    where: { id: { in: result.map(r => r.GameId) } },
    select: { id: true, name: true, price: true, releaseDate: true }
  });

  return result.map(r => {
    const game = games.find(g => g.id === r.GameId);
    if (!game) return null;
    return {
      id: game.id,
      name: game.name,
      price: Number(game.price),
      releaseDate: game.releaseDate,
      positiveReviews: Number(r.positiveReviews),
      reviewCount: Number(r.reviewCount)
    } as TrendingGame;
  }).filter((g): g is TrendingGame => g !== null);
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

export async function getGenreDistribution(): Promise<GenreCount[]> {
  const games = await prisma.game.findMany({
    select: { genres: true },
  });

  const counts = new Map<string, number>();
  for (const g of games) {
    const genres = parseGenres(g.genres);
    for (const genre of genres) {
      const key = genre || "Unknown";
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .map(([genre, count]) => ({ genre, count }))
    .filter((g) => g.genre && g.count > 0)
    .sort((a, b) => b.count - a.count);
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

export type FeedItem =
  | { type: "reaction"; id: number; userId: number; username: string; profilePicture: string | null; emoji: string; gameId: number | null; gameName: string | null; commentId: number | null; createdAt: Date; }
  | { type: "comment"; id: number; userId: number; username: string; profilePicture: string | null; comment: string; gameId: number; gameName: string; createdAt: Date; }
  | { type: "review"; id: number; userId: number; username: string; profilePicture: string | null; review: boolean; gameId: number; gameName: string; createdAt: Date; };

export async function getFeed(friendIds: number[], page: number, total: number): Promise<{ items: FeedItem[]; hasMore: boolean }> {
  if (friendIds.length === 0) return { items: [], hasMore: false };

  const skip = (page - 1) * total;
  // Fetch enough items from each table to cover pagination after combining
  // We need skip + total + 1 items total, so fetch that many from each table
  const fetchLimit = skip + total + 1;

  const [reactions, comments, reviews] = await Promise.all([
    prisma.reaction.findMany({
      where: { UserId: { in: friendIds } },
      include: {
        User: { select: { username: true, profilePicture: true } },
        Game: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: fetchLimit,
    }),
    prisma.commentGame.findMany({
      where: { UserId: { in: friendIds } },
      include: {
        User: { select: { username: true, profilePicture: true } },
        Game: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: fetchLimit,
    }),
    prisma.reviewGame.findMany({
      where: { UserId: { in: friendIds } },
      include: {
        User: { select: { username: true, profilePicture: true } },
        Game: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: fetchLimit,
    }),
  ]);

  const feed: FeedItem[] = [
    ...reactions.map((r) => ({
      type: "reaction" as const,
      id: r.id,
      userId: r.UserId,
      username: r.User.username,
      profilePicture: r.User.profilePicture,
      emoji: r.emoji,
      gameId: r.GameId,
      gameName: r.Game?.name ?? null,
      commentId: r.CommentId,
      createdAt: r.createdAt,
    })),
    ...comments.map((c) => ({
      type: "comment" as const,
      id: c.id,
      userId: c.UserId,
      username: c.User.username,
      profilePicture: c.User.profilePicture,
      comment: c.comment,
      gameId: c.Game.id,
      gameName: c.Game.name,
      createdAt: c.createdAt,
    })),
    ...reviews.map((r) => ({
      type: "review" as const,
      id: r.id,
      userId: r.UserId,
      username: r.User.username,
      profilePicture: r.User.profilePicture,
      review: r.review,
      gameId: r.Game.id,
      gameName: r.Game.name,
      createdAt: r.createdAt,
    })),
  ];

  // Sort by createdAt descending (newest first)
  feed.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  // Apply pagination AFTER combining and sorting
  const paginated = feed.slice(skip, skip + total + 1);
  const hasMore = paginated.length > total;

  return { items: paginated.slice(0, total), hasMore };
}