/**
 * @jest-environment jsdom
 */
import { render, screen, waitFor } from "@testing-library/react";
import { LoginButton } from "./LoginButton";

describe("LoginButton", () => {
  beforeEach(() => {
    global.fetch = jest.fn();
  });

  it("shows loading state initially", () => {
    (global.fetch as jest.Mock).mockImplementation(
      () => new Promise(() => {})
    );
    render(<LoginButton />);
    expect(screen.getByText("Loading…")).toBeInTheDocument();
  });

  it("shows Sign in through Steam when not logged in", async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      json: () => Promise.resolve({ user: null }),
    });
    render(<LoginButton />);
    await waitFor(() => {
      expect(screen.getByText("Sign in through Steam")).toBeInTheDocument();
    });
    const link = screen.getByRole("link", { name: /sign in through steam/i });
    expect(link).toHaveAttribute("href", "/api/auth/steam");
  });

  it("shows user info and Log out when logged in", async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      json: () =>
        Promise.resolve({
          user: {
            userId: 1,
            username: "TestUser",
            avatar: "https://example.com/avatar.jpg",
          },
        }),
    });
    render(<LoginButton />);
    await waitFor(() => {
      expect(screen.getByText("TestUser")).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: /log out/i })).toBeInTheDocument();
  });
});
