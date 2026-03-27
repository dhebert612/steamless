/**
 * @jest-environment jsdom
 */
import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { GameDetails, GameBundle, PlayerProgress } from "@/lib/game-types";
import GameDescription, { enjoymentEmoji } from "./GameDescription";
import { SessionProvider, type SessionUser } from "@/app/components/providers/SessionProvider";
import { predictPlaytime } from "@/lib/playtime-prediction";

/** Renders GameDescription and waits for GameComments async fetch to complete (avoids act() warnings). */
async function renderAndWait(ui: React.ReactElement, user: SessionUser | null = null) {
  const result = render(
    <SessionProvider initialUser={user}>
      {ui}
    </SessionProvider>
  );
  await waitFor(
    () => {
      const signInLink = screen.queryByRole("link", { name: /sign in through steam/i });
      const commentInput = screen.queryByPlaceholderText(/share your thoughts/i);
      expect(signInLink || commentInput).toBeTruthy();
    },
    { timeout: 2000 }
  );
  return result;
}

beforeEach(() => {
  global.fetch = jest.fn((url: string) => {
    if (url.includes("/api/comment/game/")) {
      return Promise.resolve({ json: () => Promise.resolve({ comments: [] }) } as Response);
    }
    if (url.includes("/api/review/game/")) {
      return Promise.resolve({ json: () => Promise.resolve({ review: [] }) } as Response);
    }
    return Promise.reject(new Error(`Unexpected fetch: ${url}`));
  }) as jest.Mock;
});

describe('enjoymentEmoji helper', () => {
  test('returns No reviews for null or NaN', () => {
    expect(enjoymentEmoji(null)).toEqual({ emoji: '😶', label: 'No reviews' });
    expect(enjoymentEmoji(Number.NaN)).toEqual({ emoji: '😶', label: 'No reviews' });
  });

  test('returns correct emoji and label for thresholds', () => {
    expect(enjoymentEmoji(95)).toEqual({ emoji: '😁', label: 'Very positive' });
    expect(enjoymentEmoji(80)).toEqual({ emoji: '😁', label: 'Very positive' });
    expect(enjoymentEmoji(79.9)).toEqual({ emoji: '🙂', label: 'Mostly positive' });
    expect(enjoymentEmoji(60)).toEqual({ emoji: '🙂', label: 'Mostly positive' });
    expect(enjoymentEmoji(50)).toEqual({ emoji: '😐', label: 'Mixed' });
    expect(enjoymentEmoji(40)).toEqual({ emoji: '😐', label: 'Mixed' });
    expect(enjoymentEmoji(30)).toEqual({ emoji: '😕', label: 'Mostly negative' });
    expect(enjoymentEmoji(20)).toEqual({ emoji: '😕', label: 'Mostly negative' });
    expect(enjoymentEmoji(10)).toEqual({ emoji: '😠', label: 'Very negative' });
    expect(enjoymentEmoji(0)).toEqual({ emoji: '😠', label: 'Very negative' });
  });
});

const defaultGame: GameDetails = {
  id: 1934300,
  name: "Armored Brigade II",
  releaseDate: "Apr 8, 2025",
  price: 39.99,
  priceFormatted: "$39.99",
  desc: "A tactical wargame set in the Cold War era.",
  developers: ["Veitikka Studios"],
  publisher: "Matrix Games",
  categories: ["Single-player", "Steam Workshop"],
  genres: ["Simulation", "Strategy"],
  linux: false,
  image: "https://example.com/header.jpg",
  reviewEnjoyment: 86,
  reviewCount: 1250,
  activePlayerCount: 500,
};

describe("GameDescription", () => {
  it("renders game name and release date", async () => {
    await renderAndWait(<GameDescription game={defaultGame} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Armored Brigade II"
    );
    expect(screen.getByText(/Release: Apr 8, 2025/)).toBeInTheDocument();
  });

  it("shows formatted price when priceFormatted is provided", async () => {
    await renderAndWait(<GameDescription game={defaultGame} />);
    expect(screen.getByText("$39.99")).toBeInTheDocument();
  });

  it("falls back to formatted price from numeric price when priceFormatted is missing", async () => {
    const game = { ...defaultGame, priceFormatted: undefined };
    await renderAndWait(<GameDescription game={game} />);
    expect(screen.getByText("$39.99")).toBeInTheDocument();
  });

  it("shows discount badge, original price, and sale price when discounted", async () => {
    const game = {
      ...defaultGame,
      price: 14.99,
      priceFormatted: "$14.99",
      discountPercent: 50,
      initialFormatted: "$29.99",
    };
    await renderAndWait(<GameDescription game={game} />);
    expect(screen.getByText("-50%")).toBeInTheDocument();
    expect(screen.getByText("$29.99")).toBeInTheDocument();
    expect(screen.getByText("$14.99")).toBeInTheDocument();
  });

  it("shows Linux badge when linux is true", async () => {
    const game = { ...defaultGame, linux: true };
    await renderAndWait(<GameDescription game={game} />);
    expect(screen.getByText("Linux")).toBeInTheDocument();
  });

  it("hides Linux badge when linux is false", async () => {
    await renderAndWait(<GameDescription game={defaultGame} />);
    expect(screen.queryByText("Linux")).toBeNull();
  });

  it("renders developer and publisher", async () => {
    await renderAndWait(<GameDescription game={defaultGame} />);
    expect(screen.getByText("Developer")).toBeInTheDocument();
    expect(screen.getByText("Veitikka Studios")).toBeInTheDocument();
    expect(screen.getByText("Publisher")).toBeInTheDocument();
    expect(screen.getByText("Matrix Games")).toBeInTheDocument();
  });

  it("shows review enjoyment and count", async () => {
    await renderAndWait(<GameDescription game={defaultGame} />);
    expect(screen.getByText("86.0%")).toBeInTheDocument();
    expect(screen.getByText("1.3K reviews")).toBeInTheDocument();
  });

  it("shows placeholder when review enjoyment is null", async () => {
    const game = { ...defaultGame, reviewEnjoyment: undefined };
    await renderAndWait(<GameDescription game={game} />);
    expect(screen.getByText("—")).toBeInTheDocument();
    expect(screen.getByText("Review")).toBeInTheDocument();
  });

  it("formats review count as millions when >= 1M", async () => {
    const game = { ...defaultGame, reviewEnjoyment: 90, reviewCount: 1_500_000 };
    await renderAndWait(<GameDescription game={game} />);
    expect(screen.getByText("1.50 M reviews")).toBeInTheDocument();
  });

  it("shows active player count", async () => {
    await renderAndWait(<GameDescription game={defaultGame} />);
    expect(screen.getByText("500")).toBeInTheDocument();
    expect(screen.getByText("In-Game")).toBeInTheDocument();
  });

  it("shows placeholder when active player count is null", async () => {
    const game = { ...defaultGame, activePlayerCount: undefined };
    await renderAndWait(<GameDescription game={game} />);
    const placeholders = screen.getAllByText("—");
    expect(placeholders.length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Active players")).toBeInTheDocument();
  });

  it("shows Avg. playtime when averagePlaytimeMinutes is provided", async () => {
    const game = { ...defaultGame, averagePlaytimeMinutes: 90 };
    await renderAndWait(<GameDescription game={game} />);
    expect(screen.getByText("1h 30m")).toBeInTheDocument();
    expect(screen.getByText("Avg. playtime")).toBeInTheDocument();
  });

  it("hides Avg. playtime when averagePlaytimeMinutes is not provided", async () => {
    await renderAndWait(<GameDescription game={defaultGame} />);
    expect(screen.queryByText("Avg. playtime")).toBeNull();
  });

  it("shows Your playtime when ownPlaytimeMinutes is provided", async () => {
    await renderAndWait(<GameDescription game={defaultGame} ownPlaytimeMinutes={90} />);
    expect(screen.getByText("1h 30m")).toBeInTheDocument();
    expect(screen.getByText("Your playtime")).toBeInTheDocument();
  });

  it("formats playtime as minutes only when under 1 hour", async () => {
    await renderAndWait(<GameDescription game={defaultGame} ownPlaytimeMinutes={45} />);
    expect(screen.getByText("45m")).toBeInTheDocument();
  });

  it("hides Your playtime when ownPlaytimeMinutes is not provided", async () => {
    await renderAndWait(<GameDescription game={defaultGame} />);
    expect(screen.queryByText("Your playtime")).toBeNull();
  });

  it("renders About section with description", async () => {
    await renderAndWait(<GameDescription game={defaultGame} />);
    expect(screen.getByRole("heading", { name: "About" })).toBeInTheDocument();
    expect(
      screen.getByText("A tactical wargame set in the Cold War era.")
    ).toBeInTheDocument();
  });

  it("renders Genres and Features tags", async () => {
    await renderAndWait(<GameDescription game={defaultGame} />);
    expect(screen.getByText("Genres")).toBeInTheDocument();
    expect(screen.getByText("Simulation")).toBeInTheDocument();
    expect(screen.getByText("Strategy")).toBeInTheDocument();
    expect(screen.getByText("Features")).toBeInTheDocument();
    expect(screen.getByText("Single-player")).toBeInTheDocument();
    expect(screen.getByText("Steam Workshop")).toBeInTheDocument();
  });

  it("renders game image when provided", async () => {
    await renderAndWait(<GameDescription game={defaultGame} />);
    const img = screen.getByRole("img", { name: "Armored Brigade II" });
    // Next.js Image uses optimized src; original URL is encoded in the query
    expect(img.getAttribute("src")).toContain("example.com");
    expect(img.getAttribute("src")).toContain("header.jpg");
  });

  it("shows placeholder when image is missing", async () => {
    const game = { ...defaultGame, image: undefined };
    await renderAndWait(<GameDescription game={game} />);
    expect(screen.getByText("Game artwork")).toBeInTheDocument();
  });

  it("renders Playtime Prediction section (chart shows unavailable when API fetch is not mocked)", async () => {
    await renderAndWait(<GameDescription game={defaultGame} />);
    expect(screen.getByRole("heading", { name: "Playtime Prediction" })).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText("Playtime data unavailable.")).toBeInTheDocument();
    });
  });

  /**
   * Mutation-hardened: UI must reflect the same `predictPlaytime` output as the API would return.
   * Wrong trend thresholds, swapped axes, or dropping the fetch success path should fail here.
   */
  describe("Playtime Prediction with mocked API success", () => {
    const AVERAGE_FOREVER = 6000;
    const AVERAGE_2W = 6600;
    const predictionPayload = {
      averageForever: AVERAGE_FOREVER,
      average2Weeks: AVERAGE_2W,
      medianForever: 5800,
      prediction: predictPlaytime(AVERAGE_FOREVER, AVERAGE_2W),
    };

    beforeEach(() => {
      global.fetch = jest.fn((url: string) => {
        if (url.includes(`/api/games/${defaultGame.id}/playtime-stats`)) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(predictionPayload),
          } as Response);
        }
        if (url.includes("/api/comment/game/")) {
          return Promise.resolve({ json: () => Promise.resolve({ comments: [] }) } as Response);
        }
        if (url.includes("/api/review/game/")) {
          return Promise.resolve({ json: () => Promise.resolve({ review: [] }) } as Response);
        }
        return Promise.reject(new Error(`Unexpected fetch: ${url}`));
      }) as jest.Mock;
    });

    it("renders Rising trend and formatted stats aligned with predictPlaytime output", async () => {
      expect(predictionPayload.prediction.trend).toBe("rising");

      await renderAndWait(<GameDescription game={defaultGame} />);

      await waitFor(() => {
        expect(screen.queryByText("Loading playtime data…")).not.toBeInTheDocument();
      });
      expect(screen.queryByText("Playtime data unavailable.")).not.toBeInTheDocument();

      expect(screen.getAllByText("100h").length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText("110h").length).toBeGreaterThanOrEqual(1);

      const trendBadge = document.querySelector('[data-trend="rising"]');
      expect(trendBadge).not.toBeNull();
      expect(trendBadge).toHaveTextContent("↑");
      expect(trendBadge).toHaveTextContent("Rising");

      const { confidence, predictedNextMonth } = predictionPayload.prediction;
      const sub = screen.getByText(
        new RegExp(`${confidence}% confidence · next`)
      );
      expect(sub).toBeInTheDocument();
      expect(sub.textContent).toContain(
        predictedNextMonth >= 60
          ? predictedNextMonth % 60 === 0
            ? `${Math.floor(predictedNextMonth / 60)}h`
            : `${Math.floor(predictedNextMonth / 60)}h ${predictedNextMonth % 60}m`
          : `${predictedNextMonth} min`
      );
    });
  });

  it("renders Play Now button with steam protocol to open game store page", async () => {
    await renderAndWait(<GameDescription game={defaultGame} />);
    const link = screen.getByRole("link", { name: "Play Now!" });
    expect(link).toHaveAttribute("href", "https://store.steampowered.com/app/1934300");
  });

  it("shows Read more when description is long", async () => {
    const longDesc = Array(100).fill("word").join(" ");
    const game = { ...defaultGame, desc: longDesc };
    await renderAndWait(<GameDescription game={game} />);
    expect(screen.getByRole("button", { name: "Read more" })).toBeInTheDocument();
  });

  it("hides Read more when description is short", async () => {
    await renderAndWait(<GameDescription game={defaultGame} />);
    expect(screen.queryByRole("button", { name: /Read more/i })).toBeNull();
  });

  it("renders Reviews & Comments section with sign-in or comment form", async () => {
    await renderAndWait(<GameDescription game={defaultGame} />);
    const signInLink = screen.getByRole("link", { name: /sign in through steam/i });
    expect(signInLink).toBeInTheDocument();
    expect(screen.getByText(/to leave a comment/)).toBeInTheDocument();
  });

  it("renders Similar games section when similarGames provided", async () => {
    const similarGames = [
      { id: 730, name: "Counter-Strike 2", image: "https://example.com/cs2.jpg" },
      { id: 1934300, name: "Armored Brigade II", image: "https://example.com/ab2.jpg" },
    ];
    await renderAndWait(<GameDescription game={defaultGame} similarGames={similarGames} />);
    expect(screen.getByRole("heading", { name: "Similar games" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Counter-Strike 2/ })).toHaveAttribute("href", "/games/730");
    expect(screen.getByRole("link", { name: /Armored Brigade II/ })).toHaveAttribute("href", "/games/1934300");
  });

  it("hides Similar games section when similarGames is empty", async () => {
    await renderAndWait(<GameDescription game={defaultGame} similarGames={[]} />);
    expect(screen.queryByRole("heading", { name: "Similar games" })).toBeNull();
  });

  describe("Bundles", () => {
    const mockBundle: GameBundle = {
      packageId: 12345,
      name: "Complete Edition",
      headerImage: "https://example.com/bundle.jpg",
      apps: [
        { id: 1934300, name: "Armored Brigade II" },
        { id: 730, name: "Counter-Strike 2" },
      ],
      price: 49.99,
      priceFormatted: "$49.99",
      discountPercent: 20,
      initialFormatted: "$62.49",
      saveText: "Save on all 2 items!",
    };

    it("renders Bundles section when bundles provided", async () => {
      await renderAndWait(<GameDescription game={defaultGame} bundles={[mockBundle]} />);
      expect(screen.getByRole("heading", { name: "Bundles" })).toBeInTheDocument();
      expect(screen.getByText("Buy Complete Edition")).toBeInTheDocument();
      expect(screen.getByText("Save on all 2 items!")).toBeInTheDocument();
      expect(screen.getByText("$49.99")).toBeInTheDocument();
      expect(screen.getByText("$62.49")).toBeInTheDocument();
      expect(screen.getByText("-20%")).toBeInTheDocument();
    });

    it("renders View on Steam link for bundle", async () => {
      await renderAndWait(<GameDescription game={defaultGame} bundles={[mockBundle]} />);
      const link = screen.getByRole("link", { name: "View on Steam" });
      expect(link).toHaveAttribute("href", "https://store.steampowered.com/sub/12345/");
      expect(link).toHaveAttribute("target", "_blank");
    });

    it("hides Bundles section when bundles is empty", async () => {
      await renderAndWait(<GameDescription game={defaultGame} bundles={[]} />);
      expect(screen.queryByRole("heading", { name: "Bundles" })).toBeNull();
    });
  });

  describe("GameComments integration", () => {
    it("shows sign-in prompt when user is not logged in", async () => {
      await renderAndWait(<GameDescription game={defaultGame} />);
      const signInLink = await screen.findByRole("link", { name: /sign in through steam/i });
      expect(signInLink).toHaveAttribute("href", "/api/auth/steam");
      expect(screen.getByText(/to leave a comment/)).toBeInTheDocument();
    });

    it("shows comment input when user is logged in", async () => {
      await renderAndWait(
        <GameDescription game={defaultGame} />,
        { userId: 1, username: "TestUser" }
      );
      await waitFor(() => {
        expect(screen.getByPlaceholderText(/Share your thoughts/i)).toBeInTheDocument();
      });
      expect(screen.getByRole("button", { name: "Post Comment" })).toBeInTheDocument();
    });
  });

  describe("Playtime edge cases", () => {
    it("formats playtime as 0m when zero minutes", async () => {
      await renderAndWait(<GameDescription game={defaultGame} ownPlaytimeMinutes={0} />);
      expect(screen.getByText("0m")).toBeInTheDocument();
    });

    it("formats playtime as hours only when no remainder", async () => {
      await renderAndWait(<GameDescription game={defaultGame} ownPlaytimeMinutes={150 * 60} />);
      expect(screen.getByText("150h")).toBeInTheDocument();
    });
  });

  describe("Player progress / achievements", () => {
    const mockPlayerProgress: PlayerProgress = {
      totalAchievements: 10,
      unlockedCount: 3,
      achievements: [
        { apiname: "ach1", name: "First Win", description: "Win your first game", achieved: true, unlocktime: 1700000000 },
        { apiname: "ach2", name: "Veteran", description: "Play 100 hours", achieved: false },
      ],
    };

    it("renders Your progress section when playerProgress provided", async () => {
      await renderAndWait(<GameDescription game={defaultGame} playerProgress={mockPlayerProgress} />);
      expect(screen.getByRole("heading", { name: "Your progress" })).toBeInTheDocument();
      expect(screen.getByText("3 / 10 achievements")).toBeInTheDocument();
      expect(screen.getByText("First Win")).toBeInTheDocument();
      expect(screen.getByText("Veteran")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "View all" })).toBeInTheDocument();
    });

    it("hides Your progress section when playerProgress not provided", async () => {
      await renderAndWait(<GameDescription game={defaultGame} />);
      expect(screen.queryByRole("heading", { name: "Your progress" })).toBeNull();
    });
  });

  describe("Achievements modal", () => {
    const mockPlayerProgress: PlayerProgress = {
      totalAchievements: 5,
      unlockedCount: 2,
      achievements: [
        { apiname: "ach1", name: "Achievement One", description: "", achieved: true },
        { apiname: "ach2", name: "Achievement Two", description: "", achieved: false },
      ],
    };

    it("opens achievements modal when View all is clicked", async () => {
      const user = userEvent.setup();
      await renderAndWait(<GameDescription game={defaultGame} playerProgress={mockPlayerProgress} />);
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "View all" }));
      const dialog = screen.getByRole("dialog");
      expect(dialog).toBeInTheDocument();
      expect(dialog).toHaveTextContent("2 of 5 achievements earned");
      expect(dialog).toHaveTextContent("Achievement One");
      expect(dialog).toHaveTextContent("Achievement Two");
    });

    it("closes achievements modal when Close button is clicked", async () => {
      const user = userEvent.setup();
      await renderAndWait(<GameDescription game={defaultGame} playerProgress={mockPlayerProgress} />);
      await user.click(screen.getByRole("button", { name: "View all" }));
      expect(screen.getByRole("dialog")).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Close" }));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("closes achievements modal when Escape is pressed", async () => {
      const user = userEvent.setup();
      await renderAndWait(<GameDescription game={defaultGame} playerProgress={mockPlayerProgress} />);
      await user.click(screen.getByRole("button", { name: "View all" }));
      expect(screen.getByRole("dialog")).toBeInTheDocument();

      await user.keyboard("{Escape}");
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });
});
