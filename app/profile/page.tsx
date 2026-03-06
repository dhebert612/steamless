/**
 * /profile — redirect server component.
 * Unauthenticated users are sent back to the home page.
 * Authenticated users are forwarded to their own profile at /profile/[id].
 * This avoids the client needing to know its own user ID before navigating.
 */
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";

export default async function ProfileRedirect() {
  const session = await getSession();

  if (!session.userId) {
    redirect("/");
  }

  redirect(`/profile/${session.userId}`);
}
