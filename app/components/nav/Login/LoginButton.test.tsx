/**
 * @jest-environment jsdom
 */
import { render, screen, waitFor } from "@testing-library/react";
import { LoginButton } from "./LoginButton";
import { SessionProvider, type SessionUser } from "@/app/components/providers/SessionProvider";

function renderLoginButton(user: SessionUser | null = null) {
  return render(
    <SessionProvider initialUser={user}>
      <LoginButton />
    </SessionProvider>
  );
}

describe("LoginButton", () => {
  beforeEach(() => {
    global.fetch = jest.fn();
  });

  it("shows Sign in through Steam when not logged in", async () => {
    renderLoginButton();
    await waitFor(() => {
      expect(screen.getByText("Sign in through Steam")).toBeInTheDocument();
    });
    const link = screen.getByRole("link", { name: /sign in through steam/i });
    expect(link).toHaveAttribute("href", "/api/auth/steam");
  });

  it("shows user info and Log out when logged in", async () => {
    renderLoginButton({
      userId: 1,
      username: "TestUser",
      avatar: "https://example.com/avatar.jpg",
    });
    await waitFor(() => {
      expect(screen.getByText("TestUser")).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: /log out/i })).toBeInTheDocument();
  });
});
