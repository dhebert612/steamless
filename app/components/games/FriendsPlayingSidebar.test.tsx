/**
 * @jest-environment jsdom
 */
import React, { act } from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { FriendPredictionResult } from "@/lib/game-types";
import FriendsPlayingSidebar from "./FriendsPlayingSidebar";

const GAME_ID = 440;
const GAME_NAME = "Team Fortress 2";

function mockFriendsResponse(friends: FriendPredictionResult[]) {
  global.fetch = jest.fn((url: string | Request) => {
    const u = typeof url === "string" ? url : url.url;
    if (u === `/api/games/${GAME_ID}/friends-prediction`) {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ friends }),
      } as Response);
    }
    return Promise.reject(new Error(`Unexpected fetch: ${u}`));
  }) as jest.Mock;
}

beforeEach(() => {
  global.fetch = jest.fn(() =>
    Promise.resolve({
      ok: true,
      json: () => Promise.resolve({ friends: [] }),
    } as Response)
  ) as jest.Mock;
});

describe("FriendsPlayingSidebar", () => {
  it("shows loading until fetch resolves", async () => {
    let resolveJson: (v: unknown) => void = () => {};
    const pending = new Promise<Response>((resolve) => {
      resolveJson = (body) =>
        resolve({
          ok: true,
          json: () => Promise.resolve(body),
        } as Response);
    });
    global.fetch = jest.fn(() => pending) as jest.Mock;

    render(<FriendsPlayingSidebar gameId={GAME_ID} gameName={GAME_NAME} />);
    expect(screen.getByText("Loading…")).toBeInTheDocument();

    await act(async () => {
      resolveJson({ friends: [] });
    });
  });

  it("requests friends-prediction for the given game id", async () => {
    mockFriendsResponse([]);
    render(<FriendsPlayingSidebar gameId={GAME_ID} gameName={GAME_NAME} />);
    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(`/api/games/${GAME_ID}/friends-prediction`);
    });
  });

  it("shows error when fetch is not ok", async () => {
    global.fetch = jest.fn(() =>
      Promise.resolve({ ok: false, json: () => Promise.resolve({}) } as Response)
    ) as jest.Mock;

    render(<FriendsPlayingSidebar gameId={GAME_ID} gameName={GAME_NAME} />);
    await waitFor(() => {
      expect(screen.getByText("Could not load friends data.")).toBeInTheDocument();
    });
  });

  it("shows error when fetch rejects", async () => {
    global.fetch = jest.fn(() => Promise.reject(new Error("network"))) as jest.Mock;
    render(<FriendsPlayingSidebar gameId={GAME_ID} gameName={GAME_NAME} />);
    await waitFor(() => {
      expect(screen.getByText("Could not load friends data.")).toBeInTheDocument();
    });
  });

  it("shows empty copy with game name when there are no friends", async () => {
    mockFriendsResponse([]);
    render(<FriendsPlayingSidebar gameId={GAME_ID} gameName={GAME_NAME} />);
    await waitFor(() => {
      expect(
        screen.getByText(`No friends found for ${GAME_NAME}.`)
      ).toBeInTheDocument();
    });
  });

  it("renders table headers and friend link to Steam profile", async () => {
    const friends: FriendPredictionResult[] = [
      {
        steamId: "76561198000000001",
        personaName: "Alex",
        avatarUrl: "https://avatars.example/a.png",
        isPrivate: false,
        predictedMinutes: 120,
        actualMinutes: 180,
        ownsGame: true,
        exceedancePercent: 50,
        genreMatchCount: 2,
      },
    ];
    mockFriendsResponse(friends);
    render(<FriendsPlayingSidebar gameId={GAME_ID} gameName={GAME_NAME} />);

    await waitFor(() => {
      expect(screen.getByRole("link", { name: /Alex/i })).toHaveAttribute(
        "href",
        "https://steamcommunity.com/profiles/76561198000000001"
      );
    });

    expect(screen.getByText("Friend")).toBeInTheDocument();
    expect(screen.getByText("Predicted")).toBeInTheDocument();
    expect(screen.getByText("Actual")).toBeInTheDocument();
    expect(screen.getByText("Delta")).toBeInTheDocument();
    expect(screen.getByText("2h")).toBeInTheDocument(); // predicted
    expect(screen.getByText("3h")).toBeInTheDocument(); // actual 180m
    const badge = screen.getByText("+50%");
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveAttribute("data-exceeded", "true");
  });

  it("formats minutes under 1h and shows negative delta without plus", async () => {
    mockFriendsResponse([
      {
        steamId: "s2",
        personaName: "Bo",
        isPrivate: false,
        predictedMinutes: 90,
        actualMinutes: 45,
        ownsGame: true,
        exceedancePercent: -50,
        genreMatchCount: 1,
      },
    ]);
    render(<FriendsPlayingSidebar gameId={GAME_ID} gameName={GAME_NAME} />);

    await waitFor(() => {
      expect(screen.getByText("1h 30m")).toBeInTheDocument();
    });
    expect(screen.getByText("45m")).toBeInTheDocument();
    const badge = screen.getByText("-50%");
    expect(badge).toHaveAttribute("data-exceeded", "false");
  });

  it("shows placeholder avatar and em dashes when no prediction", async () => {
    mockFriendsResponse([
      {
        steamId: "s3",
        personaName: "NoMeta",
        isPrivate: false,
        predictedMinutes: null,
        actualMinutes: null,
        ownsGame: false,
        exceedancePercent: null,
        genreMatchCount: 0,
      },
    ]);
    render(<FriendsPlayingSidebar gameId={GAME_ID} gameName={GAME_NAME} />);

    await waitFor(() => {
      expect(screen.getByRole("link", { name: /NoMeta/i })).toBeInTheDocument();
    });
    const row = screen.getByRole("link", { name: /NoMeta/i }).closest("li");
    expect(row).not.toBeNull();
    expect(within(row!).getByText("?")).toBeInTheDocument();
    const cells = within(row!).getAllByText("—");
    expect(cells.length).toBeGreaterThanOrEqual(2);
  });

  it("shows Private, Not played, and no delta when applicable", async () => {
    mockFriendsResponse([
      {
        steamId: "priv",
        personaName: "Secret",
        isPrivate: true,
        predictedMinutes: null,
        actualMinutes: null,
        ownsGame: false,
        exceedancePercent: null,
        genreMatchCount: 0,
      },
      {
        steamId: "owns0",
        personaName: "OwnerZero",
        isPrivate: false,
        predictedMinutes: 60,
        actualMinutes: 0,
        ownsGame: true,
        exceedancePercent: null,
        genreMatchCount: 1,
      },
    ]);
    render(<FriendsPlayingSidebar gameId={GAME_ID} gameName={GAME_NAME} />);

    await waitFor(() => {
      expect(screen.getByText("Private")).toBeInTheDocument();
    });
    expect(screen.getByText("Not played")).toBeInTheDocument();
  });

  it("shows hide-private toggle with count and filters list when checked", async () => {
    const user = userEvent.setup();
    mockFriendsResponse([
      {
        steamId: "pub",
        personaName: "PublicPal",
        isPrivate: false,
        predictedMinutes: 60,
        actualMinutes: 60,
        ownsGame: true,
        exceedancePercent: 0,
        genreMatchCount: 1,
      },
      {
        steamId: "prv",
        personaName: "PrivatePal",
        isPrivate: true,
        predictedMinutes: null,
        actualMinutes: null,
        ownsGame: false,
        exceedancePercent: null,
        genreMatchCount: 0,
      },
    ]);
    render(<FriendsPlayingSidebar gameId={GAME_ID} gameName={GAME_NAME} />);

    await waitFor(() => {
      expect(screen.getByRole("link", { name: /PublicPal/i })).toBeInTheDocument();
    });
    expect(screen.getByRole("link", { name: /PrivatePal/i })).toBeInTheDocument();

    const toggle = screen.getByRole("checkbox", {
      name: /Hide friends with private libraries \(1\)/i,
    });
    await user.click(toggle);

    expect(screen.getByRole("link", { name: /PublicPal/i })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /PrivatePal/i })).not.toBeInTheDocument();
  });

  it("shows message when every friend is private and filter hides all", async () => {
    const user = userEvent.setup();
    mockFriendsResponse([
      {
        steamId: "a",
        personaName: "A",
        isPrivate: true,
        predictedMinutes: null,
        actualMinutes: null,
        ownsGame: false,
        exceedancePercent: null,
        genreMatchCount: 0,
      },
    ]);
    render(<FriendsPlayingSidebar gameId={GAME_ID} gameName={GAME_NAME} />);

    await waitFor(() => {
      expect(
        screen.getByRole("checkbox", { name: /Hide friends with private libraries/i })
      ).toBeInTheDocument();
    });
    await user.click(screen.getByRole("checkbox"));

    expect(
      screen.getByText(
        /Everyone in this list has a private library\. Turn off the filter above to show them\./
      )
    ).toBeInTheDocument();
  });

  it("does not show hide-private toggle when no private friends", async () => {
    mockFriendsResponse([
      {
        steamId: "only",
        personaName: "OnlyPublic",
        isPrivate: false,
        predictedMinutes: 30,
        actualMinutes: 30,
        ownsGame: true,
        exceedancePercent: 0,
        genreMatchCount: 1,
      },
    ]);
    render(<FriendsPlayingSidebar gameId={GAME_ID} gameName={GAME_NAME} />);

    await waitFor(() => {
      expect(screen.getByRole("link", { name: /OnlyPublic/i })).toBeInTheDocument();
    });
    expect(
      screen.queryByRole("checkbox", { name: /Hide friends with private libraries/i })
    ).not.toBeInTheDocument();
  });
});
