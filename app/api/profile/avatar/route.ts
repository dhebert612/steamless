import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { updateUserAvatar, getUserById } from "@crud";
import {
  getBlobServiceClient,
  getBlobContainerName,
  getBlobBaseUrl,
} from "@/lib/blob-client";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_SIZE = 5 * 1024 * 1024; // 5 MB

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get("avatar") as File | null;

  if (!file) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }

  if (!ALLOWED_TYPES.includes(file.type)) {
    return NextResponse.json(
      { error: "Invalid file type. Allowed: JPEG, PNG, WebP, GIF" },
      { status: 400 }
    );
  }

  if (file.size > MAX_SIZE) {
    return NextResponse.json(
      { error: "File too large. Maximum 5 MB" },
      { status: 400 }
    );
  }

  const blobServiceClient = getBlobServiceClient();
  const containerName = getBlobContainerName();
  const containerClient = blobServiceClient.getContainerClient(containerName);

  // Delete old avatar from blob storage if it exists
  const user = await getUserById(session.userId);
  if (user?.profilePicture) {
    const baseUrl = getBlobBaseUrl();
    if (user.profilePicture.startsWith(baseUrl)) {
      const oldBlobName = user.profilePicture.slice(baseUrl.length + 1); // +1 for the /
      try {
        const oldBlobClient = containerClient.getBlockBlobClient(oldBlobName);
        await oldBlobClient.deleteIfExists();
      } catch {
        // Non-critical: old blob cleanup failure shouldn't block upload
      }
    }
  }

  // Upload new avatar
  const ext = file.name.split(".").pop() ?? "jpg";
  const blobName = `avatars/${session.userId}-${Date.now()}.${ext}`;
  const blockBlobClient = containerClient.getBlockBlobClient(blobName);

  const buffer = Buffer.from(await file.arrayBuffer());
  await blockBlobClient.upload(buffer, buffer.length, {
    blobHTTPHeaders: { blobContentType: file.type },
  });

  const avatarUrl = `${getBlobBaseUrl()}/${blobName}`;

  // Update DB
  await updateUserAvatar(session.userId, avatarUrl);

  // Update session avatar so navbar reflects immediately
  session.avatar = avatarUrl;
  await session.save();

  return NextResponse.json({ avatarUrl });
}
