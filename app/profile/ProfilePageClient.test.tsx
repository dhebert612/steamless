/**
 * @jest-environment jsdom
 */

/**
 * Unit tests for ProfilePageClient.
 *
 * Covers:
 *  - Achievement comparison modal (show/hide, pagination, accessibility)
 *  - Error handling for bio save and avatar upload failures
 *
 * Mocks: next/image, next/link, ReactionPicker, global.fetch
 */
import React from "react";
import { render, screen, within, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ProfilePageClient from "./ProfilePageClient";

// ─── Next.js shims ────────────────────────────────────────────────────────────

jest.mock("next/image", () => ({
  __esModule: true,
  default: ({ src, alt }: { src: string; alt: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} />
  ),
}));

jest.mock("next/link", () => ({
  __esModule: true,
  default: ({
    href,
    children,
  }: {
    href: string;
    children: React.ReactNode;
  }) => <a href={href}>{children}</a>,
}));

jest.mock("../components/reaction/ReactionPicker", () => ({
  ReactionPicker: () => null,
}));

// ─── Test fixtures ────────────────────────────────────────────────────────────

const MOCK_USER = { id: 1, username: "TestUser", steamId: "76561197960435530" };

const MOCK_GAME = {
  appid: 730,
  name: "Counter-Strike 2",
  playtime_forever: 1000,
  img_icon_url: "abc123",
};

const MOCK_FRIEND = {
  steamid: "76561197960435531",
  personaname: "FriendUser",
  avatarfull: "https://example.com/friend-avatar.jpg",
  playtimeMinutes: 500,
};

/**
 * Builds `total` achievements. The first `achievedCount` have achieved=true.
 * globalPercent descends from 90 so earlier achievements are more "common".
 */
function buildAchievements(total: number, achievedCount: number) {
  return Array.from({ length: total }, (_, i) => ({
    apiname: `ach_${i}`,
    name: `Achievement ${i + 1}`,
    description: `Desc ${i + 1}`,
    achieved: i < achievedCount,
    globalPercent: Math.max(0.1, 90 - i * 3),
    icon: `https://example.com/icon${i}.jpg`,
    icongray: `https://example.com/icongray${i}.jpg`,
  }));
}

function setupFetch({
  userAchievements = buildAchievements(25, 5),
  friendAchievements = buildAchievements(25, 3),
}: {
  userAchievements?: ReturnType<typeof buildAchievements>;
  friendAchievements?: ReturnType<typeof buildAchievements>;
} = {}) {
  global.fetch = jest.fn((url: string | URL) => {
    const u = url.toString();

    if (u.includes(`/api/profile/${MOCK_USER.id}`))
      return ok({ comments: [], reviews: [] });

    if (u.includes("/api/profile/steam/games"))
      return ok({ games: [MOCK_GAME] });

    if (u.includes("/api/profile/steam/friends-with-game"))
      return ok({ friends: [MOCK_FRIEND] });

    if (u.includes("/api/profile/steam/friends"))
      return ok({ friends: [] });

    if (u.includes("/api/profile/steam/game-stats"))
      return ok({ gameName: "Counter-Strike 2", achievements: userAchievements });

    if (u.includes("/api/profile/steam/friend-game-stats"))
      return ok({
        friendSteamId: MOCK_FRIEND.steamid,
        friendName: MOCK_FRIEND.personaname,
        gameName: "Counter-Strike 2",
        achievements: friendAchievements,
      });

    return Promise.reject(new Error(`Unexpected fetch: ${u}`));
  });
}

function ok(body: unknown) {
  return Promise.resolve({ ok: true, json: () => Promise.resolve(body) } as Response);
}

function fail(body: unknown = {}) {
  return Promise.resolve({ ok: false, json: () => Promise.resolve(body) } as Response);
}

/** Minimal fetch mock for tests that only need the profile to render (no Steam data). */
function setupFetchMinimal(overrides: Record<string, () => ReturnType<typeof ok>> = {}) {
  global.fetch = jest.fn((url: string | URL, init?: RequestInit) => {
    const u = url.toString();
    const method = (init as RequestInit | undefined)?.method ?? "GET";
    const key = method === "GET" ? u.split("?")[0] : `${method} ${u.split("?")[0]}`;

    for (const [pattern, handler] of Object.entries(overrides)) {
      if (key.includes(pattern)) return handler();
    }

    if (u.includes(`/api/profile/${MOCK_USER.id}`)) return ok({ comments: [], reviews: [] });
    if (u.includes("/api/profile/steam/games")) return ok({ games: [] });
    if (u.includes("/api/profile/steam/friends")) return ok({ friends: [] });
    if (u.includes("/api/profile/catalog-value")) return ok({ totalValue: 0 });

    // Unexpected calls are silently ignored (equivalent to network error caught in component)
    return Promise.reject(new Error(`Unexpected fetch: ${method} ${u}`));
  });
}

// ─── Helper: navigate to and open the comparison modal ───────────────────────

async function openComparisonModal(user: ReturnType<typeof userEvent.setup>) {
  render(<ProfilePageClient user={MOCK_USER} isOwnProfile={true} />);

  // Switch to Games tab
  await user.click(screen.getByRole("button", { name: /^games$/i }));

  // Click the game card
  const gameCard = await screen.findByRole("button", {
    name: /counter-strike 2/i,
  });
  await user.click(gameCard);

  // Click the friend button inside the "Friends Who Play" section
  const friendBtn = await screen.findByRole("button", {
    name: /frienduser/i,
  });
  await user.click(friendBtn);

  // Return the comparison modal (not the stats-panel which is also role=dialog)
  return screen.findByRole("dialog", { name: /compare:/i });
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("ProfilePageClient – achievement comparison modal", () => {
  beforeEach(() => setupFetch());
  afterEach(() => jest.clearAllMocks());

  // ── Show More button visibility ──────────────────────────────────────────

  it("shows 'Show all' button when there are more than 20 achievements", async () => {
    const user = userEvent.setup();
    await openComparisonModal(user);

    expect(
      screen.getByRole("button", { name: /show all 25 achievements/i })
    ).toBeInTheDocument();
  });

  it("does not show 'Show all' button when there are 20 or fewer achievements", async () => {
    setupFetch({
      userAchievements: buildAchievements(10, 3),
      friendAchievements: buildAchievements(10, 2),
    });
    const user = userEvent.setup();
    await openComparisonModal(user);

    expect(
      screen.queryByRole("button", { name: /show all/i })
    ).not.toBeInTheDocument();
  });

  // ── Expand / collapse ────────────────────────────────────────────────────

  it("switches to 'Show less' after clicking 'Show all'", async () => {
    const user = userEvent.setup();
    await openComparisonModal(user);

    await user.click(
      screen.getByRole("button", { name: /show all 25 achievements/i })
    );

    expect(
      screen.getByRole("button", { name: /show less/i })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /show all/i })
    ).not.toBeInTheDocument();
  });

  it("returns to 'Show all' after clicking 'Show less'", async () => {
    const user = userEvent.setup();
    await openComparisonModal(user);

    await user.click(screen.getByRole("button", { name: /show all 25/i }));
    await user.click(screen.getByRole("button", { name: /show less/i }));

    expect(
      screen.getByRole("button", { name: /show all 25 achievements/i })
    ).toBeInTheDocument();
  });

  it("shows exactly 20 achievement rows before expanding", async () => {
    const user = userEvent.setup();
    const dialog = await openComparisonModal(user);

    // Each achievement cell in the table contains the achievement name
    const achievementNames = within(dialog).getAllByText(/^Achievement \d+$/);
    expect(achievementNames).toHaveLength(20);
  });

  it("shows all 25 achievement rows after expanding", async () => {
    const user = userEvent.setup();
    const dialog = await openComparisonModal(user);

    await user.click(
      within(dialog).getByRole("button", { name: /show all 25/i })
    );

    const achievementNames = within(dialog).getAllByText(/^Achievement \d+$/);
    expect(achievementNames).toHaveLength(25);
  });

  // ── Sort order ───────────────────────────────────────────────────────────

  it("places achievements unlocked by either player before locked ones", async () => {
    const user = userEvent.setup();
    const dialog = await openComparisonModal(user);

    // Expand to see all 25
    await user.click(within(dialog).getByRole("button", { name: /show all/i }));

    // buildAchievements(25, 5): user has ach_0..ach_4 (Achievement 1–5)
    // buildAchievements(25, 3): friend has ach_0..ach_2 (Achievement 1–3)
    // Either player unlocked: Achievement 1–5.  All others: locked.
    const names = within(dialog)
      .getAllByText(/^Achievement \d+$/)
      .map((el) => el.textContent ?? "");

    const firstFive = names.slice(0, 5).map((n) =>
      parseInt(n.replace("Achievement ", ""), 10)
    );
    const lastTwenty = names.slice(5).map((n) =>
      parseInt(n.replace("Achievement ", ""), 10)
    );

    // The first 5 must all come from the achieved set (1–5)
    firstFive.forEach((num) => expect(num).toBeLessThanOrEqual(5));
    // Everything after must be unachieved (> 5)
    lastTwenty.forEach((num) => expect(num).toBeGreaterThan(5));
  });

  // ── Reset on re-open ─────────────────────────────────────────────────────

  it("resets to collapsed state when the modal is re-opened", async () => {
    const user = userEvent.setup();
    await openComparisonModal(user);

    // Expand
    await user.click(screen.getByRole("button", { name: /show all 25/i }));
    expect(screen.getByRole("button", { name: /show less/i })).toBeInTheDocument();

    // Close the modal via the ✕ button
    await user.click(screen.getByRole("button", { name: /close comparison/i }));

    // Re-open for the same friend
    const friendBtn = await screen.findByRole("button", {
      name: /frienduser/i,
    });
    await user.click(friendBtn);
    await screen.findByRole("dialog", { name: /compare:/i });

    // Should be collapsed again
    expect(
      screen.getByRole("button", { name: /show all 25 achievements/i })
    ).toBeInTheDocument();
  });
});

// ─── Error handling ───────────────────────────────────────────────────────────

describe("ProfilePageClient – error handling", () => {
  afterEach(() => jest.clearAllMocks());

  it("shows an error message when bio save fails", async () => {
    setupFetchMinimal({ "PATCH /api/profile": () => fail() });
    const user = userEvent.setup();
    render(<ProfilePageClient user={MOCK_USER} isOwnProfile={true} />);

    await user.click(await screen.findByRole("button", { name: /add bio/i }));
    await user.type(screen.getByPlaceholderText(/tell others about yourself/i), "My bio");
    await user.click(screen.getByRole("button", { name: /^save$/i }));

    expect(await screen.findByText(/failed to save bio/i)).toBeInTheDocument();
  });

  it("clears the bio error when cancel is clicked", async () => {
    setupFetchMinimal({ "PATCH /api/profile": () => fail() });
    const user = userEvent.setup();
    render(<ProfilePageClient user={MOCK_USER} isOwnProfile={true} />);

    await user.click(await screen.findByRole("button", { name: /add bio/i }));
    await user.type(screen.getByPlaceholderText(/tell others about yourself/i), "My bio");
    await user.click(screen.getByRole("button", { name: /^save$/i }));
    await screen.findByText(/failed to save bio/i);

    await user.click(screen.getByRole("button", { name: /^cancel$/i }));

    expect(screen.queryByText(/failed to save bio/i)).not.toBeInTheDocument();
  });

  it("shows an error message when avatar upload returns no URL", async () => {
    setupFetchMinimal({ "/api/profile/avatar": () => ok({ error: "Upload failed" }) });
    const user = userEvent.setup();
    render(<ProfilePageClient user={MOCK_USER} isOwnProfile={true} />);

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(["content"], "avatar.jpg", { type: "image/jpeg" });
    fireEvent.change(fileInput, { target: { files: [file] } });

    expect(await screen.findByText(/upload failed/i)).toBeInTheDocument();
  });
});
