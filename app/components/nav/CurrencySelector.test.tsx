/**
 * @jest-environment jsdom
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CurrencySelector } from "./CurrencySelector";

const mockRefresh = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: mockRefresh,
  }),
}));

describe("CurrencySelector", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = jest.fn();
  });

  it("renders with current currency selected", () => {
    render(<CurrencySelector currentCurrency="de" />);
    const select = screen.getByRole("combobox", { name: /select currency/i });
    expect(select).toHaveValue("de");
  });

  it("falls back to USD when currency is invalid", () => {
    render(<CurrencySelector currentCurrency="invalid" />);
    const select = screen.getByRole("combobox", { name: /select currency/i });
    expect(select).toHaveValue("us");
  });

  it("calls PATCH /api/currency and dispatches event on change", async () => {
    (global.fetch as jest.Mock).mockResolvedValue({ ok: true });

    const dispatchSpy = jest.spyOn(window, "dispatchEvent");

    render(<CurrencySelector currentCurrency="us" />);
    const select = screen.getByRole("combobox", { name: /select currency/i });

    await userEvent.selectOptions(select, "de");

    expect(global.fetch).toHaveBeenCalledWith("/api/currency", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currency: "de" }),
    });
    expect(dispatchSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "steamless:currency",
        detail: "de",
      })
    );
    expect(mockRefresh).toHaveBeenCalled();
  });

  it("does not dispatch or refresh when fetch fails", async () => {
    (global.fetch as jest.Mock).mockResolvedValue({ ok: false });

    render(<CurrencySelector currentCurrency="us" />);
    const select = screen.getByRole("combobox", { name: /select currency/i });

    await userEvent.selectOptions(select, "gb");

    expect(global.fetch).toHaveBeenCalled();
    expect(mockRefresh).not.toHaveBeenCalled();
  });

  it("normalizes uk to gb", () => {
    render(<CurrencySelector currentCurrency="uk" />);
    const select = screen.getByRole("combobox", { name: /select currency/i });
    expect(select).toHaveValue("gb");
  });

  it("normalizes eu to de", () => {
    render(<CurrencySelector currentCurrency="eu" />);
    const select = screen.getByRole("combobox", { name: /select currency/i });
    expect(select).toHaveValue("de");
  });
});
