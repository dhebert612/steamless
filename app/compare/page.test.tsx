/**
 * @jest-environment jsdom
 */
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ComparePage from "./page";
import { SessionProvider, type SessionUser } from "@/app/components/providers/SessionProvider";

const mockPlaytimeData = [
  { genre: "Action", averagePlaytimeMinutes: 1200, medianPlaytimeMinutes: 800 },
  { genre: "RPG", averagePlaytimeMinutes: 2400, medianPlaytimeMinutes: 1500 },
];

const mockGenreDist = [
  { genre: "Action", count: 500 },
  { genre: "RPG", count: 300 },
];

const mockValueData = [
  { appId: 730, name: "Counter-Strike 2", priceDollars: 0, averagePlaytimeMinutes: 5000, hoursPerDollar: 100 },
];

const mockOwnedGames = [
  { appId: 730, name: "Counter-Strike 2", playtimeMinutes: 480 },
  { appId: 570, name: "Dota 2", playtimeMinutes: 1200 },
];

const mockFriendsPlaytime = {
  entries: [
    { label: "You", playtimeMinutes: 480, isYou: true },
    { label: "Friend1", playtimeMinutes: 675, isYou: false },
  ],
  gameId: 730,
  gameName: "Counter-Strike 2",
};

const mockMyValueGames = [
  { appId: 730, name: "Counter-Strike 2", priceDollars: 0, playtimeMinutes: 480, hoursPerDollar: 100 },
  { appId: 570, name: "Dota 2", priceDollars: 9.99, playtimeMinutes: 1200, hoursPerDollar: 2 },
];

function createFetchMock(
  overrides: Partial<{
    playtime: unknown;
    genre: unknown;
    value: unknown;
    me: unknown;
    personal: unknown;
    owned: unknown;
    friendsPlaytime: unknown;
    myValueGames: unknown;
    yourLibraryGenreDist: unknown;
    friendsGenre: unknown;
  }> = {}
) {
  const defaults = {
    playtime: mockPlaytimeData,
    genre: mockGenreDist,
    value: mockValueData,
    me: { user: null },
    personal: [],
    owned: { games: [] },
    friendsPlaytime: { entries: [], gameName: null },
    myValueGames: [],
    yourLibraryGenreDist: [],
    friendsGenre: [],
  };

  const responses = { ...defaults, ...overrides };

  return jest.fn((url: string | URL) => {
    const urlStr = typeof url === "string" ? url : url.toString();
    if (urlStr.includes("/api/compare/playtime-by-genre")) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve(responses.playtime) } as Response);
    }
    if (urlStr.includes("/api/compare/genre-distribution")) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve(responses.genre) } as Response);
    }
    if (urlStr.includes("/api/compare/value-score")) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve(responses.value) } as Response);
    }
    if (urlStr.includes("/api/auth/me")) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve(responses.me) } as Response);
    }
    if (urlStr.includes("/api/compare/personal-vs-steamspy")) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve(responses.personal) } as Response);
    }
    if (urlStr.includes("/api/compare/owned-games")) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve(responses.owned) } as Response);
    }
    if (urlStr.includes("/api/compare/friends-playtime")) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve(responses.friendsPlaytime) } as Response);
    }
    if (urlStr.includes("/api/compare/my-value-games")) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve(responses.myValueGames) } as Response);
    }
    if (urlStr.includes("/api/compare/your-library-genre-distribution")) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve(responses.yourLibraryGenreDist ?? []) } as Response);
    }
    if (urlStr.includes("/api/compare/friends-genre")) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve(responses.friendsGenre ?? []) } as Response);
    }
    if (
      urlStr.includes("/api/compare/my-playtime-by-genre") ||
      urlStr.includes("/api/compare/price-playtime") ||
      urlStr.includes("/api/compare/backlog-age")
    ) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve([]) } as Response);
    }
    return Promise.reject(new Error(`Unexpected fetch: ${urlStr}`));
  });
}

jest.mock("@/app/components/compare/PlaytimeByGenreChart", () => ({
  __esModule: true,
  default: ({ data }: { data: unknown[] }) => <div data-testid="playtime-chart">Playtime ({data.length} items)</div>,
}));

jest.mock("@/app/components/compare/GenreDistributionChart", () => ({
  __esModule: true,
  default: ({ data }: { data: unknown[] }) => <div data-testid="genre-dist-chart">GenreDist ({data.length} items)</div>,
}));

jest.mock("@/app/components/compare/ValueScoreChart", () => ({
  __esModule: true,
  default: ({ data }: { data: unknown[] }) => <div data-testid="value-chart">Value ({data.length} items)</div>,
}));

jest.mock("@/app/components/compare/PersonalVsSteamSpyChart", () => ({
  __esModule: true,
  default: () => <div data-testid="personal-chart">Personal vs SteamSpy</div>,
}));

jest.mock("@/app/components/compare/FriendsPlaytimeChart", () => ({
  __esModule: true,
  default: () => <div data-testid="friends-playtime-chart">Friends Playtime</div>,
}));

jest.mock("@/app/components/compare/MyPlaytimeByGenreChart", () => ({
  __esModule: true,
  default: () => <div data-testid="my-genre-chart">My Genre</div>,
}));

jest.mock("@/app/components/compare/FriendsGenreChart", () => ({
  __esModule: true,
  default: () => <div data-testid="friends-genre-chart">Friends Genre</div>,
}));

jest.mock("@/app/components/compare/PricePlaytimeChart", () => ({
  __esModule: true,
  default: () => <div data-testid="price-playtime-chart">Price Playtime</div>,
}));

jest.mock("@/app/components/compare/BacklogAgeChart", () => ({
  __esModule: true,
  default: () => <div data-testid="backlog-age-chart">Backlog Age</div>,
}));

const LOGGED_IN_USER: SessionUser = {
  userId: 1,
  steamId: "123",
  username: "TestUser",
};

function renderComparePage(user: SessionUser | null = null) {
  return render(
    <SessionProvider initialUser={user}>
      <ComparePage />
    </SessionProvider>
  );
}

describe("Compare page", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("shows loading state initially", () => {
    (global.fetch as jest.Mock) = createFetchMock();

    renderComparePage(LOGGED_IN_USER);
    expect(screen.getByRole("heading", { name: "Compare" })).toBeInTheDocument();
  });

  it("renders title and subtitle when loaded", async () => {
    (global.fetch as jest.Mock) = createFetchMock();

    renderComparePage(LOGGED_IN_USER);

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Compare" })).toBeInTheDocument();
    });
    expect(screen.getByText(/Compare your library, playtime, and friends/)).toBeInTheDocument();
  });

  it("shows genre and value charts when logged in with data", async () => {
    const mockYourLibGenre = [{ genre: "Action", count: 15 }];
    const mockFriendsGenre = [{ genre: "FPS", count: 8 }];
    (global.fetch as jest.Mock) = createFetchMock({
      me: { user: { steamId: "123" } },
      owned: { games: mockOwnedGames },
      friendsPlaytime: mockFriendsPlaytime,
      yourLibraryGenreDist: mockYourLibGenre,
      friendsGenre: mockFriendsGenre,
      myValueGames: mockMyValueGames,
    });

    renderComparePage(LOGGED_IN_USER);

    await waitFor(() => {
      const genreCharts = screen.getAllByTestId("genre-dist-chart");
      expect(genreCharts).toHaveLength(2); // Your library + Friends' genres
    });
    expect(screen.getByTestId("value-chart")).toBeInTheDocument();
  });

  it("shows sign-in prompts for auth-gated sections when not logged in", async () => {
    (global.fetch as jest.Mock) = createFetchMock({ me: { user: null } });

    renderComparePage();

    await waitFor(() => {
      expect(screen.getByText("Sign in with Steam to see your playtime by genre.")).toBeInTheDocument();
      expect(screen.getByText("Sign in with Steam to compare your playtime with the average.")).toBeInTheDocument();
    });
  });

  it("shows game selector and fetches friends playtime when logged in with owned games", async () => {
    (global.fetch as jest.Mock) = createFetchMock({
      me: { user: { steamId: "123" } },
      owned: { games: mockOwnedGames },
      friendsPlaytime: mockFriendsPlaytime,
    });

    renderComparePage(LOGGED_IN_USER);

    await waitFor(() => {
      expect(screen.getByLabelText(/Select a game to compare playtime with friends/)).toBeInTheDocument();
    });

    const select = screen.getByRole("combobox", { name: /Select a game to compare playtime with friends/i });
    expect(select).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Counter-Strike 2" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Dota 2" })).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByTestId("friends-playtime-chart")).toBeInTheDocument();
    });
  });

  it("fetches friends playtime when game selection changes", async () => {
    const fetchMock = createFetchMock({
      me: { user: { steamId: "123" } },
      owned: { games: mockOwnedGames },
      friendsPlaytime: mockFriendsPlaytime,
    });
    (global.fetch as jest.Mock) = fetchMock;

    renderComparePage(LOGGED_IN_USER);

    await waitFor(() => {
      expect(screen.getByLabelText(/Select a game to compare playtime with friends/)).toBeInTheDocument();
    });

    const select = screen.getByRole("combobox", { name: /Select a game to compare playtime with friends/i });
    await userEvent.selectOptions(select, "570");

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining("/api/compare/friends-playtime?gameId=570"));
    });
  });

  it("shows no games message when logged in but library has no playtime", async () => {
    (global.fetch as jest.Mock) = createFetchMock({
      me: { user: { steamId: "123" } },
      owned: { games: [] },
    });

    renderComparePage(LOGGED_IN_USER);

    await waitFor(() => {
      const friendsSection = screen.getByRole("heading", { name: "Friends' playtime" }).closest("section");
      expect(friendsSection).toBeInTheDocument();
      expect(within(friendsSection!).getByText("No games with playtime in your library.")).toBeInTheDocument();
    });
  });

  it("shows sign-in prompt for value chart when not logged in", async () => {
    (global.fetch as jest.Mock) = createFetchMock({ me: { user: null } });

    renderComparePage();

    await waitFor(() => {
      expect(screen.getByText("Sign in with Steam to see your best value games.")).toBeInTheDocument();
    });
  });

  it("shows section titles for all chart sections", async () => {
    (global.fetch as jest.Mock) = createFetchMock();

    renderComparePage(LOGGED_IN_USER);

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Genre distribution" })).toBeInTheDocument();
    });

    expect(screen.getByRole("heading", { name: "Genre distribution" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Top value games (hours per dollar)" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Your playtime by genre" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Price vs playtime" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Catalog age" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Your playtime vs SteamSpy average" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Friends' playtime" })).toBeInTheDocument();
  });
});
