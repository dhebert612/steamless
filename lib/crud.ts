import { prisma } from "./prisma";
import type { User, Game, CommentGame, ReviewGame } from "@prisma/client";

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