/**
 * @jest-environment jsdom
 */

/**
 * Unit tests for the /profile/[id] server component (ProfilePage).
 *
 * This server component fetches user data, comments, and reviews via direct
 * DB calls (non-live data) and passes them as props to ProfilePageClient.
 *
 * Mocks:
 *  - @crud (getUserById, getCommentByUserId, getReviewByUserId): Mocked because
 *    unit tests run without a database connection. These functions are Prisma
 *    queries that require a live SQL Server instance. The actual DB queries are
 *    tested separately in integration/e2e tests.
 *  - @/lib/session (getSession): Mocked because the session depends on HTTP
 *    cookies/iron-session which aren't available in the test environment.
 *  - next/navigation (notFound): Mocked to verify 404 behavior without triggering
 *    Next.js routing internals.
 *  - ../ProfilePageClient: Mocked to isolate the server component test from the
 *    client component's rendering behavior — we only care that the right props
 *    are passed down.
 *
 * Why NOT real DB calls:
 *  - These are fast, isolated unit tests verifying the server component's logic
 *    (validation, data fetching orchestration, prop passing).
 *  - Real DB calls would require a running SQL Server instance and test data seeding,
 *    which belongs in integration or e2e tests (Playwright).
 */
import React from "react";

// ─── Mocks must be set up before imports ──────────────────────────────────────

jest.mock("@crud", () => ({
  getUserById: jest.fn(),
  getCommentByUserId: jest.fn(),
  getReviewByUserId: jest.fn(),
}));

jest.mock("@/lib/prisma", () => ({
  prisma: {
    game: {
      findMany: jest.fn().mockResolvedValue([]),
    },
  },
}));

jest.mock("@/lib/session", () => ({
  getSession: jest.fn(),
}));

const mockNotFound = jest.fn();
jest.mock("next/navigation", () => ({
  notFound: (...args: unknown[]) => {
    mockNotFound(...args);
    // Throw to simulate Next.js notFound() halting rendering
    throw new Error("NEXT_NOT_FOUND");
  },
}));

// Mock the client component to capture the props it receives
let capturedProps: Record<string, unknown> | null = null;
jest.mock("../ProfilePageClient", () => ({
  __esModule: true,
  default: (props: Record<string, unknown>) => {
    capturedProps = props;
    return <div data-testid="profile-client" />;
  },
}));

import { render } from "@testing-library/react";
import { getUserById, getCommentByUserId, getReviewByUserId } from "@crud";
import { getSession } from "@/lib/session";
import ProfilePage from "./page";

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("ProfilePage server component", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    capturedProps = null;
  });

  it("calls notFound for non-numeric route IDs", async () => {
    await expect(
      ProfilePage({ params: Promise.resolve({ id: "abc" }) })
    ).rejects.toThrow("NEXT_NOT_FOUND");

    expect(mockNotFound).toHaveBeenCalled();
    // DB should never be queried for an invalid ID
    expect(getUserById).not.toHaveBeenCalled();
  });

  it("calls notFound when the user does not exist in the DB", async () => {
    (getUserById as jest.Mock).mockResolvedValue(null);

    await expect(
      ProfilePage({ params: Promise.resolve({ id: "999" }) })
    ).rejects.toThrow("NEXT_NOT_FOUND");

    expect(getUserById).toHaveBeenCalledWith(999);
    // Comments/reviews should not be fetched if the user doesn't exist
    expect(getCommentByUserId).not.toHaveBeenCalled();
    expect(getReviewByUserId).not.toHaveBeenCalled();
  });

  it("fetches user, comments, and reviews via direct DB calls and passes them as props", async () => {
    const mockUser = {
      id: 1,
      username: "TestUser",
      steamId: "76561197960435530",
      profilePicture: "https://example.com/avatar.jpg",
      bio: "Hello world",
    };
    const mockComments = [
      { id: 10, comment: "Great game!", GameId: 100, Game: { id: 100, name: "Dota 2" } },
    ];
    const mockReviews = [
      { id: 20, review: true, GameId: 100, Game: { id: 100, name: "Dota 2" } },
    ];

    (getUserById as jest.Mock).mockResolvedValue(mockUser);
    (getCommentByUserId as jest.Mock).mockResolvedValue(mockComments);
    (getReviewByUserId as jest.Mock).mockResolvedValue(mockReviews);
    (getSession as jest.Mock).mockResolvedValue({ userId: 1 });

    // Render the server component's returned JSX to trigger the mock capture
    const jsx = await ProfilePage({ params: Promise.resolve({ id: "1" }) });
    render(jsx);

    // Verify direct DB calls were made (not API calls)
    expect(getUserById).toHaveBeenCalledWith(1);
    expect(getCommentByUserId).toHaveBeenCalledWith(1);
    expect(getReviewByUserId).toHaveBeenCalledWith(1);

    // Verify props passed to ProfilePageClient
    expect(capturedProps).toMatchObject({
      user: {
        id: 1,
        username: "TestUser",
        steamId: "76561197960435530",
        profilePicture: "https://example.com/avatar.jpg",
        bio: "Hello world",
      },
      isOwnProfile: true,
      comments: mockComments,
      reviews: mockReviews,
    });
  });

  it("sets isOwnProfile to false when viewing another user's profile", async () => {
    (getUserById as jest.Mock).mockResolvedValue({
      id: 2,
      username: "OtherUser",
      steamId: null,
      profilePicture: null,
      bio: null,
    });
    (getCommentByUserId as jest.Mock).mockResolvedValue([]);
    (getReviewByUserId as jest.Mock).mockResolvedValue([]);
    // Current session user is ID 1, viewing profile of user ID 2
    (getSession as jest.Mock).mockResolvedValue({ userId: 1 });

    const jsx = await ProfilePage({ params: Promise.resolve({ id: "2" }) });
    render(jsx);

    expect(capturedProps?.isOwnProfile).toBe(false);
  });

  it("passes empty arrays when user has no comments or reviews", async () => {
    (getUserById as jest.Mock).mockResolvedValue({
      id: 3,
      username: "NewUser",
      steamId: null,
      profilePicture: null,
      bio: null,
    });
    (getCommentByUserId as jest.Mock).mockResolvedValue([]);
    (getReviewByUserId as jest.Mock).mockResolvedValue([]);
    (getSession as jest.Mock).mockResolvedValue({ userId: 3 });

    const jsx = await ProfilePage({ params: Promise.resolve({ id: "3" }) });
    render(jsx);

    expect(capturedProps?.comments).toEqual([]);
    expect(capturedProps?.reviews).toEqual([]);
  });
});
