import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";

export default async function ProfileRedirect() {
  const session = await getSession();

  if (!session.userId) {
    redirect("/");
  }

  redirect(`/profile/${session.userId}`);
}
