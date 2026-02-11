import { GET } from "./route";

jest.mock("@/lib/session", () => ({
  getSession: jest.fn(),
}));

import { getSession } from "@/lib/session";

describe("GET /api/auth/me", () => {
  it("returns user null when not logged in", async () => {
    (getSession as jest.Mock).mockResolvedValue({ userId: undefined });
    const response = await GET();
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.user).toBeNull();
  });

  it("returns user data when logged in", async () => {
    (getSession as jest.Mock).mockResolvedValue({
      userId: 1,
      steamId: "76561197960435530",
      username: "TestUser",
      avatar: "https://example.com/avatar.jpg",
    });
    const response = await GET();
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.user).toEqual({
      userId: 1,
      steamId: "76561197960435530",
      username: "TestUser",
      avatar: "https://example.com/avatar.jpg",
    });
  });
});
