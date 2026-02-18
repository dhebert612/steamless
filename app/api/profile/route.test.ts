import type { NextRequest } from "next/server";
import { PATCH } from "./route";

jest.mock("@/lib/session", () => ({
  getSession: jest.fn(),
}));

jest.mock("@crud", () => ({
  updateUserProfile: jest.fn(),
}));

import { getSession } from "@/lib/session";
import { updateUserProfile } from "@crud";

function makeRequest(body: object) {
  return new Request("http://localhost:3000/api/profile", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }) as NextRequest;
}

describe("PATCH /api/profile", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns 401 when user is not logged in", async () => {
    (getSession as jest.Mock).mockResolvedValue({ userId: undefined });

    const response = await PATCH(makeRequest({ bio: "Hello" }));
    expect(response.status).toBe(401);
    const json = await response.json();
    expect(json.error).toContain("Unauthorized");
  });

  it("returns 400 when bio is not a string", async () => {
    (getSession as jest.Mock).mockResolvedValue({ userId: 1 });

    const response = await PATCH(makeRequest({ bio: 123 }));
    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.error).toContain("Invalid bio");
  });

  it("updates bio and returns updated user on success", async () => {
    (getSession as jest.Mock).mockResolvedValue({ userId: 1 });
    (updateUserProfile as jest.Mock).mockResolvedValue({
      id: 1,
      username: "TestUser",
      bio: "New bio",
    });

    const response = await PATCH(makeRequest({ bio: "New bio" }));
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.user.bio).toBe("New bio");
    expect(updateUserProfile).toHaveBeenCalledWith(1, { bio: "New bio" });
  });

  it("truncates bio to 500 characters", async () => {
    (getSession as jest.Mock).mockResolvedValue({ userId: 1 });
    (updateUserProfile as jest.Mock).mockResolvedValue({
      id: 1,
      username: "TestUser",
      bio: "a".repeat(500),
    });

    const longBio = "a".repeat(600);
    const response = await PATCH(makeRequest({ bio: longBio }));
    expect(response.status).toBe(200);
    expect(updateUserProfile).toHaveBeenCalledWith(1, {
      bio: "a".repeat(500),
    });
  });

  it("returns 500 when updateUserProfile returns null", async () => {
    (getSession as jest.Mock).mockResolvedValue({ userId: 1 });
    (updateUserProfile as jest.Mock).mockResolvedValue(null);

    const response = await PATCH(makeRequest({ bio: "Hello" }));
    expect(response.status).toBe(500);
    const json = await response.json();
    expect(json.error).toContain("Update failed");
  });
});
