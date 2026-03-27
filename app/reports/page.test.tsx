/**
 * @jest-environment jsdom
 *
 * Tests for app/reports/page.tsx (async server component).
 * Data is fetched via getSteamSpyPlaytimeFullByGenres, getGenreDistribution, getTopValueGames — mocked
 * so Jest never loads Prisma/MSSQL. Charts are mocked.
 */

jest.mock("@/lib/steamspy-genre", () => ({
  getSteamSpyPlaytimeFullByGenres: jest.fn(),
}));

jest.mock("@/lib/crud", () => ({
  getGenreDistribution: jest.fn(),
}));

jest.mock("@/lib/steamspy-top", () => ({
  getTopValueGames: jest.fn(),
}));

jest.mock("@/app/components/compare/PlaytimeByGenreChart", () => ({
  __esModule: true,
  default: ({ data }: { data: unknown[] }) => (
    <div data-testid="playtime-by-genre-chart" data-count={data.length} />
  ),
}));

jest.mock("@/app/components/compare/GenreDistributionChart", () => ({
  __esModule: true,
  default: ({ data }: { data: unknown[] }) => (
    <div data-testid="genre-dist-chart" data-count={data.length} />
  ),
}));

jest.mock("@/app/components/compare/ValueScoreChart", () => ({
  __esModule: true,
  default: ({ data }: { data: unknown[] }) => (
    <div data-testid="value-chart" data-count={data.length} />
  ),
}));

import { render, screen, waitFor } from "@testing-library/react";
import ReportsPage from "./page";
import { getSteamSpyPlaytimeFullByGenres } from "@/lib/steamspy-genre";
import { getGenreDistribution } from "@/lib/crud";
import { getTopValueGames } from "@/lib/steamspy-top";

const mockPlaytime = getSteamSpyPlaytimeFullByGenres as jest.MockedFunction<
  typeof getSteamSpyPlaytimeFullByGenres
>;
const mockGenre = getGenreDistribution as jest.MockedFunction<typeof getGenreDistribution>;
const mockTopValue = getTopValueGames as jest.MockedFunction<typeof getTopValueGames>;

const PLAYTIME_DATA = [
  { genre: "Action", averagePlaytimeMinutes: 1200, medianPlaytimeMinutes: 800 },
  { genre: "RPG", averagePlaytimeMinutes: 2400, medianPlaytimeMinutes: 1500 },
];
const GENRE_DATA = [
  { genre: "Action", count: 500 },
  { genre: "RPG", count: 300 },
];
const VALUE_DATA = [
  {
    appId: 730,
    name: "Counter-Strike 2",
    priceDollars: 0,
    averagePlaytimeMinutes: 5000,
    hoursPerDollar: 100,
  },
];

function resolvedPayload(overrides?: Partial<{
  playtimeData: typeof PLAYTIME_DATA;
  genreDistData: typeof GENRE_DATA;
  valueData: typeof VALUE_DATA;
}>) {
  return {
    playtimeData: PLAYTIME_DATA,
    genreDistData: GENRE_DATA,
    valueData: VALUE_DATA,
    ...overrides,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  const { playtimeData, genreDistData, valueData } = resolvedPayload();
  mockPlaytime.mockResolvedValue(playtimeData);
  mockGenre.mockResolvedValue(genreDistData);
  mockTopValue.mockResolvedValue(valueData);
});

async function renderReportsPage() {
  const ui = await ReportsPage();
  render(ui);
}

describe("ReportsPage", () => {
  describe("data fetching", () => {
    it("loads playtime, genre, and value data in parallel", async () => {
      await renderReportsPage();

      expect(mockPlaytime).toHaveBeenCalledTimes(1);
      expect(mockGenre).toHaveBeenCalledTimes(1);
      expect(mockTopValue).toHaveBeenCalledWith(15);
    });
  });

  describe("renders with data", () => {
    it("passes playtime data through PlaytimeSection to PlaytimeByGenreChart", async () => {
      await renderReportsPage();

      await waitFor(() => {
        expect(screen.getByTestId("playtime-by-genre-chart")).toHaveAttribute(
          "data-count",
          String(PLAYTIME_DATA.length)
        );
      });
    });

    it("passes genre distribution data to GenreDistributionChart", async () => {
      await renderReportsPage();

      expect(screen.getByTestId("genre-dist-chart")).toHaveAttribute(
        "data-count",
        String(GENRE_DATA.length)
      );
    });

    it("passes value data to ValueScoreChart", async () => {
      await renderReportsPage();

      expect(screen.getByTestId("value-chart")).toHaveAttribute(
        "data-count",
        String(VALUE_DATA.length)
      );
    });

    it("renders all three section headings", async () => {
      await renderReportsPage();

      expect(
        screen.getByRole("heading", { name: "Average vs median playtime by genre" })
      ).toBeInTheDocument();
      expect(screen.getByRole("heading", { name: "Genre distribution" })).toBeInTheDocument();
      expect(
        screen.getByRole("heading", { name: "Top value games (hours per dollar)" })
      ).toBeInTheDocument();
    });
  });

  describe("empty state handling", () => {
    it("hides the playtime section when playtime data is empty", async () => {
      mockPlaytime.mockResolvedValue([]);
      await renderReportsPage();

      expect(screen.queryByTestId("playtime-by-genre-chart")).not.toBeInTheDocument();
      expect(
        screen.queryByRole("heading", { name: "Average vs median playtime by genre" })
      ).not.toBeInTheDocument();
    });

    it("shows fallback text when genre distribution data is empty", async () => {
      mockGenre.mockResolvedValue([]);
      await renderReportsPage();

      expect(screen.getByText("No genre data available.")).toBeInTheDocument();
      expect(screen.queryByTestId("genre-dist-chart")).not.toBeInTheDocument();
    });

    it("shows fallback text when value data is empty", async () => {
      mockTopValue.mockResolvedValue([]);
      await renderReportsPage();

      expect(screen.getByText("No value data available.")).toBeInTheDocument();
      expect(screen.queryByTestId("value-chart")).not.toBeInTheDocument();
    });
  });

  describe("page structure", () => {
    it("renders the page title and subtitle", async () => {
      await renderReportsPage();

      expect(screen.getByRole("heading", { name: "Reports" })).toBeInTheDocument();
      expect(screen.getByText(/Catalog-wide analytics from SteamSpy/)).toBeInTheDocument();
    });
  });

  describe("error handling", () => {
    it("propagates when a data fetch rejects", async () => {
      mockPlaytime.mockRejectedValue(new Error("SteamSpy unavailable"));

      await expect(ReportsPage()).rejects.toThrow("SteamSpy unavailable");
    });
  });
});
