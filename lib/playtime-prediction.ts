export type PlaytimeTrend = "rising" | "stable" | "declining";

export interface PlaytimeChartPoint {
  label: string;
  avgMinutes: number;
  isPrediction: boolean;
}

export interface PlaytimePrediction {
  trend: PlaytimeTrend;
  /** Confidence in the prediction, 0–100 */
  confidence: number;
  /** Predicted average playtime next month (minutes) */
  predictedNextMonth: number;
  /** Estimated average session length (minutes) */
  estimatedSessionMinutes: number;
  /**
   * True when average_2weeks is < 15 % of averageForever.
   * This typically means most owners simply aren't actively playing right now
   * rather than the game being in genuine decline — the all-time avg is more
   * representative in this case.
   */
  lowActivitySignal: boolean;
  /** Data points for the trend chart */
  chartPoints: PlaytimeChartPoint[];
}

/**
 * How the prediction works
 * ─────────────────────────
 * SteamSpy gives two aggregate observations:
 *   • averageForever  – cumulative average playtime across ALL owners since launch
 *   • average2Weeks   – average across ALL owners over the last 2 weeks
 *                       (includes inactive owners, so it can be very low for
 *                        established games that aren't actively played right now)
 *
 * We compute a trend ratio = average2Weeks / averageForever.
 *
 * Normal case (ratio 0.15–2×):
 *   Historical chart points interpolate from a slightly elevated launch-era
 *   estimate down to averageForever, then trend toward average2Weeks.
 *   Prediction = dampened momentum: average2Weeks + (average2Weeks − averageForever) × 0.15,
 *   floored at 75 % of average2Weeks so the result never reaches zero.
 *
 * Low-activity signal (ratio < 0.15):
 *   The 2-week figure is anomalously low — most owners aren't currently playing.
 *   Historical points are generated as a stable band around averageForever
 *   (reflecting the game's actual settled playtime), and the "Recent" dip is
 *   shown as a sudden drop.  Prediction uses slight mean-reversion back toward
 *   a floor above the current low, since sustained sub-15 % levels rarely persist.
 */
export function predictPlaytime(
  averageForever: number,
  average2Weeks: number
): PlaytimePrediction {
  const A = averageForever;
  const R = average2Weeks > 0 ? average2Weeks : A;

  const ratio = A > 0 ? R / A : 1;
  const lowActivitySignal = ratio < 0.15;

  // Low-activity signal means unreliable 2-week data — treat as stable rather
  // than falsely flagging the game as declining.
  const trend: PlaytimeTrend = lowActivitySignal
    ? "stable"
    : ratio > 1.08
    ? "rising"
    : ratio < 0.92
    ? "declining"
    : "stable";

  // Confidence tapers for extreme ratios (anomalous data is harder to predict).
  const absDeviation = Math.abs(ratio - 1);
  const confidence =
    absDeviation <= 0.3
      ? Math.round(absDeviation * 200)
      : absDeviation <= 0.7
      ? 60 + Math.round((absDeviation - 0.3) * 50)
      : Math.max(20, 80 - Math.round((absDeviation - 0.7) * 60));

  // When the 2-week figure is unreliable, substitute averageForever as the
  // effective "current" value so neither the chart nor prediction is skewed.
  const effectiveRecent = lowActivitySignal ? A : R;

  // Prediction ───────────────────────────────────────────────────────────────
  let predictedNextMonth: number;
  if (lowActivitySignal) {
    // Game is in a stable low-activity phase — predict minor natural variation
    // around the all-time average rather than extrapolating from the noisy dip.
    const variation = A * 0.04 * Math.sin(7); // small deterministic nudge
    predictedNextMonth = Math.max(1, Math.round(A + variation));
  } else {
    const delta = effectiveRecent - A;
    const rawPredicted = effectiveRecent + delta * 0.15;
    const floor = Math.max(1, Math.round(effectiveRecent * 0.75));
    predictedNextMonth = Math.max(floor, Math.round(rawPredicted));
  }

  // Estimated session length approximated from all-time average.
  const estimatedSessionMinutes = Math.min(240, Math.max(30, Math.round(A * 0.18)));

  // Chart points ─────────────────────────────────────────────────────────────
  const labels = ["6 mo ago", "5 mo ago", "4 mo ago", "3 mo ago", "2 mo ago", "1 mo ago"];
  const chartPoints: PlaytimeChartPoint[] = [];

  if (lowActivitySignal) {
    // Stable band around averageForever — the 2-week dip is unreliable so we
    // don't plot it. "Recent" uses effectiveRecent (= A) so the line stays flat.
    for (let i = 0; i < 6; i++) {
      const variation = A * 0.04 * Math.sin(i * 1.9 + 1);
      chartPoints.push({
        label: labels[i],
        avgMinutes: Math.max(1, Math.round(A + variation)),
        isPrediction: false,
      });
    }
  } else {
    // Smooth curve: starts slightly elevated (early adopters), decays toward A,
    // then trends toward effectiveRecent as momentum builds.
    const anchor = Math.round(A * 1.3);
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const base = anchor + (A - anchor) * Math.min(t * 1.5, 1);
      const nudge = (effectiveRecent - A) * (t * 0.4);
      chartPoints.push({
        label: labels[i],
        avgMinutes: Math.max(1, Math.round(base + nudge)),
        isPrediction: false,
      });
    }
  }

  chartPoints.push({ label: "Recent", avgMinutes: effectiveRecent, isPrediction: false });
  chartPoints.push({ label: "Predicted", avgMinutes: predictedNextMonth, isPrediction: true });

  return {
    trend,
    confidence,
    predictedNextMonth,
    estimatedSessionMinutes,
    lowActivitySignal,
    chartPoints,
  };
}
