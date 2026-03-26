/**
 * /profile/[id] — server component that fetches the target user and passes
 * data down to the interactive ProfilePageClient.
 *
 * Doing the DB lookup here (server-side) means the client receives fully
 * hydrated data on first render with no extra round-trip.
 * `isOwnProfile` is also resolved server-side so the client never has to
 * compare session state itself.
 *
 * Comments and reviews are fetched server-side (direct DB calls) instead of
 * through an API endpoint because this data is non-live — it doesn't change
 * while the user is viewing the profile page. This eliminates an unnecessary
 * client-side fetch round-trip on mount.
 */
import { getSession } from "@/lib/session";
import { getUserById, getCommentByUserId, getReviewByUserId } from "@crud";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import ProfilePageClient from "../ProfilePageClient";

interface ProfilePageProps {
  params: Promise<{ id: string }>;
}

export default async function ProfilePage({ params }: ProfilePageProps) {
  const { id } = await params;
  const userId = parseInt(id, 10);
  // Reject non-numeric route segments immediately
  if (isNaN(userId)) notFound();

  const user = await getUserById(userId);
  if (!user) notFound();

  const session = await getSession();
  const isOwnProfile = session.userId === user.id;

  // Direct DB calls for non-live data: comments and reviews are static for
  // the duration of a profile page visit, so we fetch them server-side once
  // rather than making the client do an extra API round-trip on mount.
  const recommendedAppIds: number[] = (() => {
    try {
      const parsed = JSON.parse(user.recommendedGames ?? "[]");
      return Array.isArray(parsed) ? parsed.map(Number).filter(Boolean) : [];
    } catch {
      return [];
    }
  })();

  const [comments, reviews, recommendedGames] = await Promise.all([
    getCommentByUserId(userId),
    getReviewByUserId(userId),
    recommendedAppIds.length > 0
      ? prisma.game.findMany({
          where: { id: { in: recommendedAppIds } },
          select: { id: true, name: true },
        })
      : Promise.resolve([]),
  ]);

  return (
    <ProfilePageClient
      user={{
        id: user.id,
        username: user.username,
        steamId: user.steamId ?? undefined,
        profilePicture: user.profilePicture ?? undefined,
        bio: user.bio ?? undefined
      }}
      isOwnProfile={isOwnProfile}
      /* Server-fetched non-live data passed as props to avoid client-side API call */
      comments={comments}
      reviews={reviews}
      recommendedGames={recommendedGames}
    />
  );
}
