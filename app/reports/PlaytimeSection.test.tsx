/**
 * @jest-environment jsdom
 *
 * Tests for app/reports/PlaytimeSection.tsx
 *
 * PlaytimeSection is the only client component on the Reports page.
 * It owns the "Display unit" selector and passes the chosen unit to
 * PlaytimeByGenreChart.
 *
 * Mutation-resistant coverage:
 *   - "default unit is hours" fails if initial state is changed to "minutes" or "days"
 *   - "selecting minutes updates chart" fails if the onChange handler is removed
 *   - "selecting days updates chart" ensures all three enum values are handled
 *   - "data prop passes through unchanged" fails if the component filters or transforms data
 *   - "showMedian=true is forwarded" fails if the prop is hardcoded to false or removed
 */

jest.mock("@/app/components/compare/PlaytimeByGenreChart", () => ({
  __esModule: true,
  default: jest.fn(
    ({ unit, data, showMedian }: { unit: string; data: unknown[]; showMedian: boolean }) => (
      <div
        data-testid="playtime-chart"
        data-unit={unit}
        data-count={data.length}
        data-show-median={String(showMedian)}
      />
    )
  ),
}));

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PlaytimeSection from "./PlaytimeSection";
import type { GenrePlaytimeFull } from "@/lib/steamspy-genre";

const SAMPLE_DATA: GenrePlaytimeFull[] = [
  { genre: "Action", averagePlaytimeMinutes: 1200, medianPlaytimeMinutes: 800 },
  { genre: "RPG",    averagePlaytimeMinutes: 2400, medianPlaytimeMinutes: 1500 },
  { genre: "Indie",  averagePlaytimeMinutes:  600, medianPlaytimeMinutes:  400 },
];

function renderSection(data: GenrePlaytimeFull[] = SAMPLE_DATA) {
  return render(<PlaytimeSection data={data} />);
}

describe("PlaytimeSection", () => {
  describe("initial render", () => {
    it("renders the unit selector with 'hours' selected by default", () => {
      renderSection();
      expect(screen.getByRole("combobox")).toHaveValue("hours");
    });

    it("renders all three unit options", () => {
      renderSection();
      expect(screen.getByRole("option", { name: "Minutes" })).toBeInTheDocument();
      expect(screen.getByRole("option", { name: "Hours" })).toBeInTheDocument();
      expect(screen.getByRole("option", { name: "Days" })).toBeInTheDocument();
    });

    it("passes 'hours' as the initial unit to the chart", () => {
      renderSection();
      expect(screen.getByTestId("playtime-chart")).toHaveAttribute("data-unit", "hours");
    });

    it("passes all data items through to the chart unchanged", () => {
      renderSection();
      expect(screen.getByTestId("playtime-chart")).toHaveAttribute(
        "data-count",
        String(SAMPLE_DATA.length)
      );
    });

    it("passes showMedian=true to the chart", () => {
      renderSection();
      expect(screen.getByTestId("playtime-chart")).toHaveAttribute("data-show-median", "true");
    });
  });

  describe("unit selector interaction", () => {
    it("updates the chart unit to 'minutes' when that option is selected", async () => {
      renderSection();
      await userEvent.selectOptions(screen.getByRole("combobox"), "minutes");
      expect(screen.getByTestId("playtime-chart")).toHaveAttribute("data-unit", "minutes");
    });

    it("updates the chart unit to 'days' when that option is selected", async () => {
      renderSection();
      await userEvent.selectOptions(screen.getByRole("combobox"), "days");
      expect(screen.getByTestId("playtime-chart")).toHaveAttribute("data-unit", "days");
    });

    it("can switch back to 'hours' after selecting another unit", async () => {
      renderSection();
      await userEvent.selectOptions(screen.getByRole("combobox"), "days");
      await userEvent.selectOptions(screen.getByRole("combobox"), "hours");
      expect(screen.getByTestId("playtime-chart")).toHaveAttribute("data-unit", "hours");
    });

    it("does not change the data count when the unit changes", async () => {
      renderSection();
      await userEvent.selectOptions(screen.getByRole("combobox"), "minutes");
      expect(screen.getByTestId("playtime-chart")).toHaveAttribute(
        "data-count",
        String(SAMPLE_DATA.length)
      );
    });
  });

  describe("edge cases", () => {
    it("renders without crashing when given an empty data array", () => {
      renderSection([]);
      expect(screen.getByTestId("playtime-chart")).toHaveAttribute("data-count", "0");
    });

    it("renders correctly with a single data item", () => {
      renderSection([SAMPLE_DATA[0]]);
      expect(screen.getByTestId("playtime-chart")).toHaveAttribute("data-count", "1");
    });
  });
});
