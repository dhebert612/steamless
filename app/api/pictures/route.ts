import { NextResponse } from "next/server";
import path from "node:path";

import {
  getBlobServiceClient,
  getBlobContainerName,
} from "@/lib/blob-client";
import { createPicture, getPictures, getUser } from "@/lib/crud";

export const runtime = "nodejs";

const MAX_SIZE_BYTES = 1024 * 1024; // 1MB
const allowedExt = new Set([".jpg", ".jpeg", ".png"]);

export async function POST(req: Request) {
  let blobService;
  try {
    blobService = getBlobServiceClient();
  } catch (e) {
    const message = e instanceof Error ? e.message : "Blob storage not configured";
    return NextResponse.json(
      { status: "error", message },
      { status: 500 }
    );
  }

  const containerName = getBlobContainerName();
  const containerClient = blobService.getContainerClient(containerName);

  // Ensure container exists (creates it if not)
  await containerClient.createIfNotExists();

  const formData = await req.formData();
  const name = formData.get("name");

  if (!name || typeof name !== "string" || name.trim() === "") {
    return NextResponse.json(
      { status: "error", message: "Missing or invalid name" },
      { status: 400 }
    );
  }

  const user = await getUser(name.trim());
  if (!user) {
    return NextResponse.json(
      { status: "error", message: "User not found" },
      { status: 404 }
    );
  }
  const userId = user.id;

  const file = formData.get("image");

  if (!(file instanceof File)) {
    return NextResponse.json(
      { status: "error", message: "No file uploaded (field name must be image)" },
      { status: 400 }
    );
  }

  if (file.size > MAX_SIZE_BYTES) {
    return NextResponse.json(
      { status: "error", message: "File too large (max 1MB)" },
      { status: 400 }
    );
  }

  const ext = path.extname(file.name).toLowerCase();
  if (!allowedExt.has(ext)) {
    return NextResponse.json(
      { status: "error", message: "Only .jpg, .jpeg, .png allowed" },
      { status: 400 }
    );
  }

  const safeName = file.name.replace(/\s+/g, "_");
  const blobName = `${Date.now()}_${safeName}`;

  const blobClient = containerClient.getBlockBlobClient(blobName);
  const buffer = Buffer.from(await file.arrayBuffer());

  await blobClient.uploadData(buffer, {
    blobHTTPHeaders: { blobContentType: file.type || "application/octet-stream" },
  });

  // Use app proxy URL so the image is viewable in the browser
  const origin = new URL(req.url).origin;
  const fullUrl = `${origin}/api/blob?name=${encodeURIComponent(blobName)}`;

  // Store URI + userId in Prisma
  await createPicture(userId, fullUrl);

  return NextResponse.json({ status: "success", fullUrl, username: user.username });
}

export async function GET() {
  const data = await getPictures();
  const picturesPath = data.map((p) => p.picture);
  return NextResponse.json(picturesPath, { status: 200 });
}
