/**
 * @jest-environment jsdom
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { GameDetails } from "@/lib/game-types";
import GameDescription from "./GameDescription";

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
  it("renders game name and release date", () => {
    render(<GameDescription game={defaultGame} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Armored Brigade II"
    );
    expect(screen.getByText(/Release: Apr 8, 2025/)).toBeInTheDocument();
  });

  it("shows formatted price when priceFormatted is provided", () => {
    render(<GameDescription game={defaultGame} />);
    expect(screen.getByText("$39.99")).toBeInTheDocument();
  });

  it("falls back to formatted price from numeric price when priceFormatted is missing", () => {
    const game = { ...defaultGame, priceFormatted: undefined };
    render(<GameDescription game={game} />);
    expect(screen.getByText("$39.99")).toBeInTheDocument();
  });

  it("shows discount badge, original price, and sale price when discounted", () => {
    const game = {
      ...defaultGame,
      price: 14.99,
      priceFormatted: "$14.99",
      discountPercent: 50,
      initialFormatted: "$29.99",
    };
    render(<GameDescription game={game} />);
    expect(screen.getByText("-50%")).toBeInTheDocument();
    expect(screen.getByText("$29.99")).toBeInTheDocument();
    expect(screen.getByText("$14.99")).toBeInTheDocument();
  });

  it("shows Linux badge when linux is true", () => {
    const game = { ...defaultGame, linux: true };
    render(<GameDescription game={game} />);
    expect(screen.getByText("Linux")).toBeInTheDocument();
  });

  it("hides Linux badge when linux is false", () => {
    render(<GameDescription game={defaultGame} />);
    expect(screen.queryByText("Linux")).toBeNull();
  });

  it("renders developer and publisher", () => {
    render(<GameDescription game={defaultGame} />);
    expect(screen.getByText("Developer")).toBeInTheDocument();
    expect(screen.getByText("Veitikka Studios")).toBeInTheDocument();
    expect(screen.getByText("Publisher")).toBeInTheDocument();
    expect(screen.getByText("Matrix Games")).toBeInTheDocument();
  });

  it("shows review enjoyment and count", () => {
    render(<GameDescription game={defaultGame} />);
    expect(screen.getByText("86.0%")).toBeInTheDocument();
    expect(screen.getByText("1.3K reviews")).toBeInTheDocument();
  });

  it("shows placeholder when review enjoyment is null", () => {
    const game = { ...defaultGame, reviewEnjoyment: undefined };
    render(<GameDescription game={game} />);
    expect(screen.getByText("—")).toBeInTheDocument();
    expect(screen.getByText("Review enjoyment")).toBeInTheDocument();
  });

  it("formats review count as millions when >= 1M", () => {
    const game = { ...defaultGame, reviewEnjoyment: 90, reviewCount: 1_500_000 };
    render(<GameDescription game={game} />);
    expect(screen.getByText("1.50 M reviews")).toBeInTheDocument();
  });

  it("shows active player count", () => {
    render(<GameDescription game={defaultGame} />);
    expect(screen.getByText("500")).toBeInTheDocument();
    expect(screen.getByText("In-Game")).toBeInTheDocument();
  });

  it("shows placeholder when active player count is null", () => {
    const game = { ...defaultGame, activePlayerCount: undefined };
    render(<GameDescription game={game} />);
    const placeholders = screen.getAllByText("—");
    expect(placeholders.length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Active players")).toBeInTheDocument();
  });

  it("renders About section with description", () => {
    render(<GameDescription game={defaultGame} />);
    expect(screen.getByRole("heading", { name: "About" })).toBeInTheDocument();
    expect(
      screen.getByText("A tactical wargame set in the Cold War era.")
    ).toBeInTheDocument();
  });

  it("renders Genres and Features tags", () => {
    render(<GameDescription game={defaultGame} />);
    expect(screen.getByText("Genres")).toBeInTheDocument();
    expect(screen.getByText("Simulation")).toBeInTheDocument();
    expect(screen.getByText("Strategy")).toBeInTheDocument();
    expect(screen.getByText("Features")).toBeInTheDocument();
    expect(screen.getByText("Single-player")).toBeInTheDocument();
    expect(screen.getByText("Steam Workshop")).toBeInTheDocument();
  });

  it("renders game image when provided", () => {
    render(<GameDescription game={defaultGame} />);
    const img = screen.getByRole("img", { name: "Armored Brigade II" });
    expect(img).toHaveAttribute("src", "https://example.com/header.jpg");
  });

  it("shows placeholder when image is missing", () => {
    const game = { ...defaultGame, image: undefined };
    render(<GameDescription game={game} />);
    expect(screen.getByText("Game artwork")).toBeInTheDocument();
  });

  it("renders Charts placeholder", () => {
    render(<GameDescription game={defaultGame} />);
    expect(screen.getByRole("heading", { name: "Charts" })).toBeInTheDocument();
    expect(screen.getByText("Charts coming soon")).toBeInTheDocument();
  });

  it("renders Reviews & Comments skeleton", () => {
    render(<GameDescription game={defaultGame} />);
    expect(
      screen.getByRole("heading", { name: "Reviews & Comments" })
    ).toBeInTheDocument();
  });

  it("renders Play Now button with steam protocol to open game store page", () => {
    render(<GameDescription game={defaultGame} />);
    const link = screen.getByRole("link", { name: "Play Now!" });
    expect(link).toHaveAttribute("href", "steam://store/1934300");
  });

  it("shows Read more when description is long", () => {
    const longDesc = Array(100).fill("word").join(" ");
    const game = { ...defaultGame, desc: longDesc };
    render(<GameDescription game={game} />);
    expect(screen.getByRole("button", { name: "Read more" })).toBeInTheDocument();
  });

  it("hides Read more when description is short", () => {
    render(<GameDescription game={defaultGame} />);
    expect(screen.queryByRole("button", { name: /Read more/i })).toBeNull();
  });

  it("renders Similar games section when similarGames provided", () => {
    const similarGames = [
      { id: 730, name: "Counter-Strike 2", image: "https://example.com/cs2.jpg" },
      { id: 1934300, name: "Armored Brigade II", image: "https://example.com/ab2.jpg" },
    ];
    render(<GameDescription game={defaultGame} similarGames={similarGames} />);
    expect(screen.getByRole("heading", { name: "Similar games" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Counter-Strike 2/ })).toHaveAttribute("href", "/games/730");
    expect(screen.getByRole("link", { name: /Armored Brigade II/ })).toHaveAttribute("href", "/games/1934300");
  });

  it("hides Similar games section when similarGames is empty", () => {
    render(<GameDescription game={defaultGame} similarGames={[]} />);
    expect(screen.queryByRole("heading", { name: "Similar games" })).toBeNull();
  });

  it("expands and collapses description when Read more is clicked", async () => {
    const user = userEvent.setup();
    const longDesc = Array(100).fill("word").join(" ");
    const game = { ...defaultGame, desc: longDesc };
    render(<GameDescription game={game} />);

    const button = screen.getByRole("button", { name: "Read more" });
    expect(screen.getByText(/word.*…/)).toBeInTheDocument();

    await user.click(button);
    expect(screen.getByRole("button", { name: "Show less" })).toBeInTheDocument();
    expect(screen.getByText(longDesc)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Show less" }));
    expect(screen.getByRole("button", { name: "Read more" })).toBeInTheDocument();
    expect(screen.getByText(/word.*…/)).toBeInTheDocument();
  });
});
