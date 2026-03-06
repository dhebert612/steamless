/**
 * /profile/[id] — server component that fetches the target user and passes
 * data down to the interactive ProfilePageClient.
 *
 * Doing the DB lookup here (server-side) means the client receives fully
 * hydrated data on first render with no extra round-trip.
 * `isOwnProfile` is also resolved server-side so the client never has to
 * compare session state itself.
 */
import { getSession } from "@/lib/session";
import { getUserById } from "@crud";
import { notFound } from "next/navigation";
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
    />
  );
}
