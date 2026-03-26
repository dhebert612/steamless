import { predictPlaytime } from "./playtime-prediction";

/**
 * These expectations are chosen to kill common mutants:
 * wrong ratio thresholds, inverted comparisons, using mean instead of branches,
 * dropping low-activity handling, or swapping trend labels.
 */
describe("predictPlaytime", () => {
  it("treats equal all-time and 2-week averages as Stable (not Rising)", () => {
    const p = predictPlaytime(6000, 6000);
    expect(p.trend).toBe("stable");
    expect(p.lowActivitySignal).toBe(false);
  });

  it("classifies ratio just above 1.08 as Rising", () => {
    const p = predictPlaytime(1000, 1081);
    expect(p.trend).toBe("rising");
    expect(p.lowActivitySignal).toBe(false);
  });

  it("classifies ratio exactly 1.08 as Stable (strict inequality for Rising)", () => {
    const p = predictPlaytime(1000, 1080);
    expect(p.trend).toBe("stable");
  });

  it("classifies ratio just below 0.92 as Declining", () => {
    const p = predictPlaytime(1000, 919);
    expect(p.trend).toBe("declining");
  });

  it("classifies ratio exactly 0.92 as Stable (strict inequality for Declining)", () => {
    const p = predictPlaytime(1000, 920);
    expect(p.trend).toBe("stable");
  });

  it("forces Stable trend when 2-week is under 15% of all-time (low-activity path)", () => {
    const p = predictPlaytime(10_000, 1499);
    expect(p.lowActivitySignal).toBe(true);
    expect(p.trend).toBe("stable");
  });

  it("does not set low-activity when ratio is exactly 0.15", () => {
    const p = predictPlaytime(10_000, 1500);
    expect(p.lowActivitySignal).toBe(false);
  });

  it("uses averageForever as effective recent when low-activity (not raw 2-week)", () => {
    const A = 8000;
    const R = 400;
    const p = predictPlaytime(A, R);
    expect(p.lowActivitySignal).toBe(true);
    const recentPoint = p.chartPoints.find((c) => c.label === "Recent");
    expect(recentPoint?.avgMinutes).toBe(A);
  });

  it("substitutes all-time when 2-week is zero (R defaults to A)", () => {
    const p = predictPlaytime(5000, 0);
    expect(p.trend).toBe("stable");
    const recent = p.chartPoints.find((c) => c.label === "Recent");
    expect(recent?.avgMinutes).toBe(5000);
  });

  it("caps estimated session at 240 minutes for huge averages", () => {
    const p = predictPlaytime(100_000, 100_000);
    expect(p.estimatedSessionMinutes).toBe(240);
  });

  it("floors estimated session at 30 minutes for tiny averages", () => {
    const p = predictPlaytime(60, 60);
    expect(p.estimatedSessionMinutes).toBe(30);
  });

  it("appends exactly one predicted chart point marked isPrediction", () => {
    const p = predictPlaytime(4000, 4000);
    const pred = p.chartPoints.filter((c) => c.isPrediction);
    expect(pred).toHaveLength(1);
    expect(pred[0].label).toBe("Predicted");
    expect(pred[0].avgMinutes).toBe(p.predictedNextMonth);
  });

  it("normal path: predicted next month respects floor vs damped momentum", () => {
    const A = 2000;
    const R = 1000;
    const p = predictPlaytime(A, R);
    expect(p.lowActivitySignal).toBe(false);
    const delta = R - A;
    const raw = R + delta * 0.15;
    const floor = Math.max(1, Math.round(R * 0.75));
    const expected = Math.max(floor, Math.round(raw));
    expect(p.predictedNextMonth).toBe(expected);
  });
});
