/**
 * @jest-environment jsdom
 *
 * Tests for app/compare/ComparePageClient.tsx
 *
 * This client component receives Phase 1 data (genre distribution) pre-fetched
 * on the server and fires Phase 2 fetches on mount.
 *
 * Mutation-resistant coverage:
 *   - "genre charts render immediately" fails if the component ignores initialYourLibGenre
 *   - "sign-in prompts when isLoggedIn=false" fails if isLoggedIn check is inverted
 *   - "Phase 2 fetches fire on mount" fails if useEffect dependency array is wrong
 *   - "no Phase 1 fetches on mount" verifies the server-side fetch isn't re-done client-side
 *   - "friends playtime re-fetches on game change" pins the selectedGameId dependency
 */

jest.mock("@/app/components/compare/GenreDistributionChart", () => ({
  __esModule: true,
  default: ({ data }: { data: { genre: string; count: number }[] }) => (
    <div data-testid="genre-dist-chart" data-count={data.length} />
  ),
}));
jest.mock("@/app/components/compare/ValueScoreChart", () => ({
  __esModule: true,
  default: ({ data }: { data: unknown[] }) => (
    <div data-testid="value-chart" data-count={data.length} />
  ),
}));
jest.mock("@/app/components/compare/PersonalVsSteamSpyChart", () => ({
  __esModule: true,
  default: () => <div data-testid="personal-chart" />,
}));
jest.mock("@/app/components/compare/FriendsPlaytimeChart", () => ({
  __esModule: true,
  default: () => <div data-testid="friends-playtime-chart" />,
}));
jest.mock("@/app/components/compare/MyPlaytimeByGenreChart", () => ({
  __esModule: true,
  default: () => <div data-testid="my-genre-chart" />,
}));
jest.mock("@/app/components/compare/PricePlaytimeChart", () => ({
  __esModule: true,
  default: () => <div data-testid="price-playtime-chart" />,
}));
jest.mock("@/app/components/compare/BacklogAgeChart", () => ({
  __esModule: true,
  default: () => <div data-testid="backlog-age-chart" />,
}));

import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ComparePageClient from "./ComparePageClient";

const YOUR_LIB_GENRE  = [{ genre: "Action", count: 10 }, { genre: "RPG", count: 5 }];
const FRIENDS_GENRE   = [{ genre: "Action", count: 8 }];
const OWNED_GAMES     = [
  { appId: 730,  name: "Counter-Strike 2", playtimeMinutes: 480 },
  { appId: 570,  name: "Dota 2",           playtimeMinutes: 1200 },
];
const VALUE_GAMES     = [
  { appId: 730, name: "CS2", priceDollars: 0, playtimeMinutes: 480, hoursPerDollar: 50 },
];

function createFetchMock(
  overrides: Partial<Record<string, unknown>> = {}
): jest.Mock {
  const defaults: Record<string, unknown> = {
    "my-value-games":  VALUE_GAMES,
    "my-playtime-by-genre": [],
    "price-playtime":  [],
    "backlog-age":     [],
    "personal-vs-steamspy": [],
    "owned-games":     { games: OWNED_GAMES },
    "friends-playtime": { entries: [], gameName: null },
    "your-library-genre-distribution": YOUR_LIB_GENRE,
    "friends-genre":   FRIENDS_GENRE,
    ...overrides,
  };

  return jest.fn((url: string) => {
    for (const [key, value] of Object.entries(defaults)) {
      if (url.includes(key)) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(value) } as Response);
      }
    }
    return Promise.reject(new Error(`Unexpected fetch: ${url}`));
  });
}

function renderClient(
  props: Partial<React.ComponentProps<typeof ComparePageClient>> = {}
) {
  return render(
    <ComparePageClient
      isLoggedIn={true}
      initialYourLibGenre={YOUR_LIB_GENRE}
      initialFriendsGenre={FRIENDS_GENRE}
      {...props}
    />
  );
}

beforeEach(() => jest.clearAllMocks());

describe("ComparePageClient", () => {
  describe("not logged in", () => {
    it("shows sign-in prompts instead of charts", () => {
      global.fetch = jest.fn();
      renderClient({ isLoggedIn: false, initialYourLibGenre: [], initialFriendsGenre: [] });

      expect(screen.getByText("Sign in with Steam to see your library genre distribution.")).toBeInTheDocument();
      expect(screen.getByText("Sign in with Steam to see your best value games.")).toBeInTheDocument();
      expect(screen.getByText("Sign in with Steam to see your playtime by genre.")).toBeInTheDocument();
      expect(screen.getByText("Sign in with Steam to compare your playtime with the average.")).toBeInTheDocument();
      expect(screen.getByText("Sign in with Steam to see how you compare with friends.")).toBeInTheDocument();
    });

    it("does not fetch any API endpoints when not logged in", () => {
      const mockFetch = jest.fn();
      global.fetch = mockFetch;

      renderClient({ isLoggedIn: false, initialYourLibGenre: [], initialFriendsGenre: [] });

      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  describe("logged in — Phase 1 data from server props", () => {
    it("renders genre distribution charts immediately from server-provided props", () => {
      global.fetch = createFetchMock();
      renderClient();

      // Charts should be present immediately — no loading spinner
      const charts = screen.getAllByTestId("genre-dist-chart");
      expect(charts).toHaveLength(2); // yourLib + friends
      expect(charts[0]).toHaveAttribute("data-count", String(YOUR_LIB_GENRE.length));
    });

    it("does NOT call /api/compare/your-library-genre-distribution on mount when data was provided", async () => {
      const mockFetch = createFetchMock();
      global.fetch = mockFetch;

      renderClient({ initialYourLibGenre: YOUR_LIB_GENRE, initialFriendsGenre: FRIENDS_GENRE });

      // Wait a tick for any effects to run
      await waitFor(() => {});

      const genreDistCalls = (mockFetch as jest.Mock).mock.calls.filter(
        ([url]: [string]) => url.includes("your-library-genre-distribution")
      );
      expect(genreDistCalls).toHaveLength(0);
    });

    it("does NOT call /api/compare/friends-genre on mount when data was provided", async () => {
      const mockFetch = createFetchMock();
      global.fetch = mockFetch;

      renderClient();
      await waitFor(() => {});

      const calls = (mockFetch as jest.Mock).mock.calls.filter(
        ([url]: [string]) => url.includes("friends-genre")
      );
      expect(calls).toHaveLength(0);
    });
  });

  describe("logged in — Phase 2 fetches on mount", () => {
    it("fetches my-value-games on mount", async () => {
      const mockFetch = createFetchMock();
      global.fetch = mockFetch;

      renderClient();

      await waitFor(() =>
        expect(mockFetch).toHaveBeenCalledWith(expect.stringContaining("my-value-games"))
      );
    });

    it("renders value chart after my-value-games data arrives", async () => {
      global.fetch = createFetchMock();
      renderClient();

      await waitFor(() =>
        expect(screen.getByTestId("value-chart")).toBeInTheDocument()
      );
      expect(screen.getByTestId("value-chart")).toHaveAttribute("data-count", "1");
    });

    it("fetches all 5 Phase 2 endpoints on mount", async () => {
      const mockFetch = createFetchMock();
      global.fetch = mockFetch;

      renderClient();

      await waitFor(() => {
        const urls: string[] = (mockFetch as jest.Mock).mock.calls.map(([u]: [string]) => u);
        expect(urls.some(u => u.includes("my-value-games"))).toBe(true);
        expect(urls.some(u => u.includes("my-playtime-by-genre"))).toBe(true);
        expect(urls.some(u => u.includes("price-playtime"))).toBe(true);
        expect(urls.some(u => u.includes("backlog-age"))).toBe(true);
        expect(urls.some(u => u.includes("personal-vs-steamspy"))).toBe(true);
      });
    });
  });

  describe("friends playtime section", () => {
    it("renders game selector after owned-games data arrives", async () => {
      global.fetch = createFetchMock();
      renderClient();

      await waitFor(() =>
        expect(screen.getByRole("combobox", { name: /Select a game/i })).toBeInTheDocument()
      );
      expect(screen.getByRole("option", { name: "Counter-Strike 2" })).toBeInTheDocument();
      expect(screen.getByRole("option", { name: "Dota 2" })).toBeInTheDocument();
    });

    it("fetches friends-playtime for the initially selected game", async () => {
      const mockFetch = createFetchMock();
      global.fetch = mockFetch;
      renderClient();

      await waitFor(() =>
        expect(mockFetch).toHaveBeenCalledWith(expect.stringContaining("friends-playtime?gameId=730"))
      );
    });

    it("re-fetches friends-playtime when the selected game changes", async () => {
      const mockFetch = createFetchMock();
      global.fetch = mockFetch;
      renderClient();

      await waitFor(() => screen.getByRole("combobox", { name: /Select a game/i }));
      await userEvent.selectOptions(
        screen.getByRole("combobox", { name: /Select a game/i }),
        "570"
      );

      await waitFor(() =>
        expect(mockFetch).toHaveBeenCalledWith(expect.stringContaining("friends-playtime?gameId=570"))
      );
    });

    it("shows 'no games' message when owned-games returns empty list", async () => {
      global.fetch = createFetchMock({ "owned-games": { games: [] } });
      renderClient();

      const heading = await screen.findByRole("heading", { name: "Friends' playtime" });
      const section = heading.closest("section")!;
      await waitFor(() =>
        expect(within(section).getByText("No games with playtime in your library.")).toBeInTheDocument()
      );
    });
  });

  describe("section titles present", () => {
    it("renders all seven section headings", async () => {
      global.fetch = createFetchMock();
      renderClient();

      await waitFor(() =>
        screen.getByRole("heading", { name: "Genre distribution" })
      );

      const headings = [
        "Genre distribution",
        "Top value games (hours per dollar)",
        "Your playtime by genre",
        "Price vs playtime",
        "Backlog age",
        "Your playtime vs SteamSpy average",
        "Friends' playtime",
      ];
      for (const name of headings) {
        expect(screen.getByRole("heading", { name })).toBeInTheDocument();
      }
    });
  });
});
