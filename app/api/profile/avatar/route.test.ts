import type { NextRequest } from "next/server";
import { POST } from "./route";

jest.mock("@/lib/session", () => ({
  getSession: jest.fn(),
}));

jest.mock("@crud", () => ({
  getUserById: jest.fn(),
  updateUserAvatar: jest.fn(),
}));

jest.mock("@/lib/blob-client", () => ({
  getBlobServiceClient: jest.fn(),
  getBlobContainerName: jest.fn(),
  getBlobBaseUrl: jest.fn(),
}));

import { getSession } from "@/lib/session";
import { getUserById, updateUserAvatar } from "@crud";
import {
  getBlobServiceClient,
  getBlobContainerName,
  getBlobBaseUrl,
} from "@/lib/blob-client";

const mockUpload = jest.fn().mockResolvedValue(undefined);
const mockDeleteIfExists = jest.fn().mockResolvedValue(undefined);
const mockGetBlockBlobClient = jest.fn().mockReturnValue({
  upload: mockUpload,
  deleteIfExists: mockDeleteIfExists,
});
const mockGetContainerClient = jest.fn().mockReturnValue({
  getBlockBlobClient: mockGetBlockBlobClient,
});

function makeFormDataRequest(
  file: File | null,
  fieldName = "avatar"
): NextRequest {
  const formData = new FormData();
  if (file) {
    formData.append(fieldName, file);
  }
  return new Request("http://localhost:3000/api/profile/avatar", {
    method: "POST",
    body: formData,
  }) as NextRequest;
}

describe("POST /api/profile/avatar", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (getBlobServiceClient as jest.Mock).mockReturnValue({
      getContainerClient: mockGetContainerClient,
    });
    (getBlobContainerName as jest.Mock).mockReturnValue("steamlessblob");
    (getBlobBaseUrl as jest.Mock).mockReturnValue(
      "http://127.0.0.1:10000/devstoreaccount1/steamlessblob"
    );
  });

  it("returns 401 when user is not logged in", async () => {
    (getSession as jest.Mock).mockResolvedValue({ userId: undefined });

    const file = new File(["image data"], "avatar.png", {
      type: "image/png",
    });
    const response = await POST(makeFormDataRequest(file));
    expect(response.status).toBe(401);
    const json = await response.json();
    expect(json.error).toContain("Unauthorized");
  });

  it("returns 400 when no file is provided", async () => {
    (getSession as jest.Mock).mockResolvedValue({
      userId: 1,
      save: jest.fn(),
    });

    const response = await POST(makeFormDataRequest(null));
    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.error).toContain("No file provided");
  });

  it("returns 400 when file type is not allowed", async () => {
    (getSession as jest.Mock).mockResolvedValue({
      userId: 1,
      save: jest.fn(),
    });

    const file = new File(["data"], "doc.pdf", {
      type: "application/pdf",
    });
    const response = await POST(makeFormDataRequest(file));
    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.error).toContain("Invalid file type");
  });

  it("returns 400 when file exceeds 5 MB", async () => {
    (getSession as jest.Mock).mockResolvedValue({
      userId: 1,
      save: jest.fn(),
    });

    // Create a file > 5 MB
    const largeContent = new ArrayBuffer(6 * 1024 * 1024);
    const file = new File([largeContent], "big.png", {
      type: "image/png",
    });
    const response = await POST(makeFormDataRequest(file));
    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.error).toContain("File too large");
  });

  it("uploads avatar and returns URL on success", async () => {
    const saveMock = jest.fn();
    (getSession as jest.Mock).mockResolvedValue({
      userId: 1,
      save: saveMock,
    });
    (getUserById as jest.Mock).mockResolvedValue({
      id: 1,
      profilePicture: null,
    });
    (updateUserAvatar as jest.Mock).mockResolvedValue({ id: 1 });

    const file = new File(["image data"], "avatar.png", {
      type: "image/png",
    });
    const response = await POST(makeFormDataRequest(file));
    expect(response.status).toBe(200);
    const json = await response.json();

    expect(json.avatarUrl).toMatch(
      /^http:\/\/127\.0\.0\.1:10000\/devstoreaccount1\/steamlessblob\/avatars\/1-\d+\.png$/
    );
    expect(mockUpload).toHaveBeenCalled();
    expect(updateUserAvatar).toHaveBeenCalledWith(1, json.avatarUrl);
    expect(saveMock).toHaveBeenCalled();
  });

  it("deletes old blob avatar before uploading new one", async () => {
    const saveMock = jest.fn();
    (getSession as jest.Mock).mockResolvedValue({
      userId: 1,
      save: saveMock,
    });
    (getUserById as jest.Mock).mockResolvedValue({
      id: 1,
      profilePicture:
        "http://127.0.0.1:10000/devstoreaccount1/steamlessblob/avatars/1-old.png",
    });
    (updateUserAvatar as jest.Mock).mockResolvedValue({ id: 1 });

    const file = new File(["new image"], "new-avatar.jpg", {
      type: "image/jpeg",
    });
    const response = await POST(makeFormDataRequest(file));
    expect(response.status).toBe(200);

    // Should have been called twice: once for delete (old), once for upload (new)
    expect(mockGetBlockBlobClient).toHaveBeenCalledWith("avatars/1-old.png");
    expect(mockDeleteIfExists).toHaveBeenCalled();
  });

  it("does not delete old avatar when it is a Steam URL", async () => {
    const saveMock = jest.fn();
    (getSession as jest.Mock).mockResolvedValue({
      userId: 1,
      save: saveMock,
    });
    (getUserById as jest.Mock).mockResolvedValue({
      id: 1,
      profilePicture: "https://avatars.steamstatic.com/abc123_full.jpg",
    });
    (updateUserAvatar as jest.Mock).mockResolvedValue({ id: 1 });

    const file = new File(["image data"], "avatar.png", {
      type: "image/png",
    });
    const response = await POST(makeFormDataRequest(file));
    expect(response.status).toBe(200);

    // deleteIfExists should NOT have been called since old pic was a Steam URL
    expect(mockDeleteIfExists).not.toHaveBeenCalled();
  });
});
