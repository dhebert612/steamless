import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { updateUserProfile } from "@crud";

export async function PATCH(request: NextRequest) {
  const session = await getSession();
  if (!session.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { bio } = body as { bio?: string };

  if (bio !== undefined && typeof bio !== "string") {
    return NextResponse.json({ error: "Invalid bio" }, { status: 400 });
  }

  const updated = await updateUserProfile(session.userId, {
    ...(bio !== undefined && { bio: bio.slice(0, 500) }),
  });

  if (!updated) {
    return NextResponse.json({ error: "Update failed" }, { status: 500 });
  }

  return NextResponse.json({ user: updated });
}
