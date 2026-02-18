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
        bio: user.bio ?? undefined,
      }}
      isOwnProfile={isOwnProfile}
    />
  );
}
