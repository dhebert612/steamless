/**
 * @jest-environment jsdom
 */
import { render, screen, waitFor } from "@testing-library/react";
import type { GameDetails } from "@/lib/game-types";

const mockGame: GameDetails = {
  id: 1934300,
  name: "Armored Brigade II",
  releaseDate: "Apr 8, 2025",
  price: 39.99,
  priceFormatted: "$39.99",
  desc: "A tactical wargame.",
  developers: ["Veitikka Studios"],
  publisher: "Matrix Games",
  categories: ["Single-player"],
  genres: ["Simulation"],
  linux: false,
};

jest.mock("next/headers", () => ({
  cookies: jest.fn(),
}));

jest.mock("@/lib/game-data", () => ({
  getGame: jest.fn(),
  getSimilarGames: jest.fn().mockResolvedValue([]),
  getBundlesForGame: jest.fn().mockResolvedValue([]),
  getPlayerProgress: jest.fn().mockResolvedValue(null),
  getFriendsPlayingGame: jest.fn().mockResolvedValue([]),
  getOwnPlaytime: jest.fn().mockResolvedValue(null),
}));

jest.mock("@/lib/session", () => ({
  getSession: jest.fn().mockResolvedValue({ steamId: undefined }),
}));

jest.mock("next/navigation", () => ({
  notFound: jest.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

const mockGetGame = jest.requireMock("@/lib/game-data").getGame as jest.Mock;
const mockCookies = jest.requireMock("next/headers").cookies as jest.Mock;
const mockNotFound = jest.requireMock("next/navigation").notFound as jest.Mock;

async function renderGamePage(id: string) {
  mockCookies.mockResolvedValue({
    get: jest.fn().mockReturnValue({ value: "us" }),
  });
  mockGetGame.mockResolvedValue(mockGame);

  const GamePage = (await import("./page")).default;
  const result = await GamePage({
    params: Promise.resolve({ id }),
  });
  render(result);
  await waitFor(
    () => {
      const signInLink = screen.queryByRole("link", { name: /sign in through steam/i });
      const commentInput = screen.queryByPlaceholderText(/share your thoughts/i);
      expect(signInLink || commentInput).toBeTruthy();
    },
    { timeout: 2000 }
  );
}

describe("Game page", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = jest.fn((url: string) => {
      if (typeof url === "string" && url.includes("/api/auth/me")) {
        return Promise.resolve({ json: () => Promise.resolve({ user: null }) } as Response);
      }
      if (typeof url === "string" && url.includes("/api/comment/game/")) {
        return Promise.resolve({ json: () => Promise.resolve({ comments: [] }) } as Response);
      }
      return Promise.reject(new Error(`Unexpected fetch: ${url}`));
    }) as jest.Mock;
  });

  it("renders game when valid id and game exists", async () => {
    await renderGamePage("1934300");

    expect(screen.getByRole("heading", { name: "Armored Brigade II" })).toBeInTheDocument();
    expect(mockGetGame).toHaveBeenCalledWith(1934300, "us");
  });

  it("passes currency from cookie to getGame", async () => {
    mockCookies.mockResolvedValue({
      get: jest.fn().mockReturnValue({ value: "ca" }),
    });
    mockGetGame.mockResolvedValue(mockGame);

    const GamePage = (await import("./page")).default;
    const result = await GamePage({
      params: Promise.resolve({ id: "1934300" }),
    });
    render(result);
    await waitFor(
      () => {
        const signInLink = screen.queryByRole("link", { name: /sign in through steam/i });
        const commentInput = screen.queryByPlaceholderText(/share your thoughts/i);
        expect(signInLink || commentInput).toBeTruthy();
      },
      { timeout: 2000 }
    );

    expect(mockGetGame).toHaveBeenCalledWith(1934300, "ca");
  });

  it("calls notFound when game is null", async () => {
    mockCookies.mockResolvedValue({
      get: jest.fn().mockReturnValue(undefined),
    });
    mockGetGame.mockResolvedValue(null);

    const GamePage = (await import("./page")).default;
    await expect(
      GamePage({ params: Promise.resolve({ id: "1934300" }) })
    ).rejects.toThrow("NEXT_NOT_FOUND");
    expect(mockNotFound).toHaveBeenCalled();
  });

  it("calls notFound when id is not a number", async () => {
    mockCookies.mockResolvedValue({
      get: jest.fn().mockReturnValue(undefined),
    });

    const GamePage = (await import("./page")).default;
    await expect(
      GamePage({ params: Promise.resolve({ id: "invalid" }) })
    ).rejects.toThrow("NEXT_NOT_FOUND");
    expect(mockNotFound).toHaveBeenCalled();
    expect(mockGetGame).not.toHaveBeenCalled();
  });
});
