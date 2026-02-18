import { GET } from "./route";

jest.mock("@/lib/session", () => ({
  getSession: jest.fn(),
}));

jest.mock("@crud", () => ({
  getUserById: jest.fn(),
}));

import { getSession } from "@/lib/session";
import { getUserById } from "@crud";

describe("GET /api/auth/me", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns user null when not logged in", async () => {
    (getSession as jest.Mock).mockResolvedValue({ userId: undefined });
    const response = await GET();
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.user).toBeNull();
  });

  it("returns user data with DB avatar when logged in", async () => {
    (getSession as jest.Mock).mockResolvedValue({
      userId: 1,
      steamId: "76561197960435530",
      username: "TestUser",
      avatar: "https://steam.example.com/avatar.jpg",
    });
    (getUserById as jest.Mock).mockResolvedValue({
      id: 1,
      username: "TestUser",
      steamId: "76561197960435530",
      profilePicture: "https://blob.example.com/avatars/1-123.png",
      bio: null,
    });

    const response = await GET();
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.user).toEqual({
      userId: 1,
      steamId: "76561197960435530",
      username: "TestUser",
      avatar: "https://blob.example.com/avatars/1-123.png",
    });
  });

  it("falls back to session avatar when DB profilePicture is empty", async () => {
    (getSession as jest.Mock).mockResolvedValue({
      userId: 1,
      steamId: "76561197960435530",
      username: "TestUser",
      avatar: "https://steam.example.com/avatar.jpg",
    });
    (getUserById as jest.Mock).mockResolvedValue({
      id: 1,
      username: "TestUser",
      steamId: "76561197960435530",
      profilePicture: "",
      bio: null,
    });

    const response = await GET();
    const json = await response.json();
    expect(json.user.avatar).toBe("https://steam.example.com/avatar.jpg");
  });

  it("falls back to session avatar when DB user is null", async () => {
    (getSession as jest.Mock).mockResolvedValue({
      userId: 999,
      steamId: "76561197960435530",
      username: "TestUser",
      avatar: "https://steam.example.com/avatar.jpg",
    });
    (getUserById as jest.Mock).mockResolvedValue(null);

    const response = await GET();
    const json = await response.json();
    expect(json.user.avatar).toBe("https://steam.example.com/avatar.jpg");
  });
});
