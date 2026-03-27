"use client";

import { useEffect, useMemo, useState, useRef } from "react";
import type { PlaytimePrediction, PlaytimeChartPoint } from "@/lib/playtime-prediction";
import styles from "./GamePlaytimeChart.module.css";

// ─── SVG layout constants ──────────────────────────────────────────────────
const VW = 760;
const VH = 240;
const PAD = { top: 16, right: 20, bottom: 44, left: 52 };
const PW = VW - PAD.left - PAD.right;
const PH = VH - PAD.top - PAD.bottom;

// ─── Helpers ───────────────────────────────────────────────────────────────

function fmtMin(m: number): string {
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem > 0 ? `${h}h ${rem}m` : `${h}h`;
}

function niceStep(raw: number): number {
  if (raw <= 0) return 1;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const frac = raw / mag;
  const nice = frac < 1.5 ? 1 : frac < 3.5 ? 2 : frac < 7.5 ? 5 : 10;
  return nice * mag;
}

/** Catmull-Rom → cubic bezier SVG path through the given points. */
function smoothPath(pts: { x: number; y: number }[]): string {
  if (pts.length < 2) return "";
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)} ${cp2x.toFixed(1)} ${cp2y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

// ─── Chart ─────────────────────────────────────────────────────────────────

interface ChartProps {
  points: PlaytimeChartPoint[];
  averageForever: number;
}

function PlaytimeLineChart({ points, averageForever }: ChartProps) {
  const [tooltip, setTooltip] = useState<{ x: number; y: number; label: string; value: number } | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  // Max Y with padding
  const maxVal = useMemo(
    () => Math.max(...points.map((p) => p.avgMinutes), averageForever) * 1.18,
    [points, averageForever]
  );


  // Y-axis ticks
  const ticks = useMemo(() => {
    const step = niceStep(maxVal / 4);
    const arr: number[] = [];
    for (let v = 0; v <= maxVal; v += step) arr.push(Math.round(v));
    return arr;
  }, [maxVal]);

  // Map data → pixel coordinates
  const coords = useMemo(
    () =>
      points.map((p, i) => ({
        x: PAD.left + (i / (points.length - 1)) * PW,
        y: PAD.top + PH - (p.avgMinutes / maxVal) * PH,
        ...p,
      })),
    [points, maxVal]
  );

  const realCoords = coords.filter((c) => !c.isPrediction);
  const predCoords = coords.filter((c) => c.isPrediction);
  const bridgeCoords = [realCoords[realCoords.length - 1], ...predCoords];

  // Reference line Y for averageForever
  const refY = PAD.top + PH - (averageForever / maxVal) * PH;

  // Area fill path (historical only)
  const areaPath =
    realCoords.length >= 2
      ? `${smoothPath(realCoords)} L ${realCoords[realCoords.length - 1].x.toFixed(1)} ${(PAD.top + PH).toFixed(1)} L ${PAD.left.toFixed(1)} ${(PAD.top + PH).toFixed(1)} Z`
      : "";

  function handleMouseEnter(
    e: React.MouseEvent<SVGCircleElement>,
    item: (typeof coords)[number]
  ) {
    if (!wrapRef.current) return;
    const rect = wrapRef.current.getBoundingClientRect();
    const svgEl = wrapRef.current.querySelector("svg");
    if (!svgEl) return;
    const svgRect = svgEl.getBoundingClientRect();
    // Map SVG viewBox coordinates to actual pixel position in the container
    const scaleX = svgRect.width / VW;
    const scaleY = svgRect.height / VH;
    setTooltip({
      x: item.x * scaleX + (svgRect.left - rect.left),
      y: item.y * scaleY + (svgRect.top - rect.top),
      label: item.label,
      value: item.avgMinutes,
    });
    void e;
  }

  return (
    <div ref={wrapRef} className={styles["chart-wrap"]}>
      <svg viewBox={`0 0 ${VW} ${VH}`} aria-label="Playtime trend chart">
        <defs>
          {/* Area gradient */}
          <linearGradient id="ptAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6366f1" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#6366f1" stopOpacity="0.01" />
          </linearGradient>
          {/* Stroke gradient — indigo */}
          <linearGradient id="ptLineGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#818cf8" />
            <stop offset="100%" stopColor="#6366f1" />
          </linearGradient>
        </defs>

        {/* ── Grid lines ────────────────────────────────────────── */}
        {ticks.map((v) => {
          const gy = PAD.top + PH - (v / maxVal) * PH;
          return (
            <line
              key={v}
              x1={PAD.left}
              y1={gy}
              x2={PAD.left + PW}
              y2={gy}
              stroke="rgb(100 116 139 / 20%)"
              strokeWidth="1"
            />
          );
        })}

        {/* ── All-time average reference line ───────────────────── */}
        {averageForever > 0 && (
          <line
            x1={PAD.left}
            y1={refY}
            x2={PAD.left + PW}
            y2={refY}
            stroke="rgb(148 163 184 / 45%)"
            strokeWidth="1"
            strokeDasharray="5 4"
          />
        )}

        {/* ── Area fill ─────────────────────────────────────────── */}
        {areaPath && (
          <path d={areaPath} fill="url(#ptAreaGrad)" />
        )}

        {/* ── Historical line ────────────────────────────────────── */}
        {realCoords.length >= 2 && (
          <path
            d={smoothPath(realCoords)}
            fill="none"
            stroke="url(#ptLineGrad)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* ── Bridge + prediction dashed line ───────────────────── */}
        {bridgeCoords.length >= 2 && (
          <path
            d={smoothPath(bridgeCoords)}
            fill="none"
            stroke="#f59e0b"
            strokeWidth="2"
            strokeDasharray="6 4"
            strokeLinecap="round"
            opacity="0.9"
          />
        )}

        {/* ── Y-axis labels ─────────────────────────────────────── */}
        {ticks.map((v) => {
          const gy = PAD.top + PH - (v / maxVal) * PH;
          return (
            <text
              key={v}
              x={PAD.left - 6}
              y={gy + 4}
              textAnchor="end"
              fill="rgb(148 163 184 / 70%)"
              fontSize="10"
              fontFamily="inherit"
            >
              {fmtMin(v)}
            </text>
          );
        })}

        {/* ── X-axis labels ─────────────────────────────────────── */}
        {coords.map((c, i) => (
          <text
            key={i}
            x={c.x}
            y={PAD.top + PH + 18}
            textAnchor="middle"
            fill={c.isPrediction ? "rgb(245 158 11 / 80%)" : "rgb(148 163 184 / 65%)"}
            fontSize="10"
            fontFamily="inherit"
          >
            {c.label}
          </text>
        ))}

        {/* ── Data point circles ─────────────────────────────────── */}
        {coords.map((c, i) => (
          <circle
            key={i}
            cx={c.x}
            cy={c.y}
            r={c.isPrediction ? 5 : 4}
            fill={c.isPrediction ? "#f59e0b" : "#6366f1"}
            stroke={c.isPrediction ? "#fbbf24" : "#818cf8"}
            strokeWidth="1.5"
            style={{ cursor: "pointer" }}
            onMouseEnter={(e) => handleMouseEnter(e, c)}
            onMouseLeave={() => setTooltip(null)}
          />
        ))}
      </svg>

      {/* ── Tooltip ───────────────────────────────────────────────── */}
      {tooltip && (
        <div
          className={styles.tooltip}
          style={{ left: tooltip.x, top: tooltip.y }}
        >
          <div className={styles["tooltip-label"]}>{tooltip.label}</div>
          <div className={styles["tooltip-value"]}>{fmtMin(tooltip.value)}</div>
        </div>
      )}
      {/* ── Legend ────────────────────────────────────────────────── */}
      <div className={styles.legend}>
        <span className={styles["legend-item"]}>
          <span className={`${styles["legend-swatch"]} ${styles["swatch-trend"]}`} />
          Estimated trend
        </span>
        <span className={styles["legend-item"]}>
          <span className={`${styles["legend-swatch"]} ${styles["swatch-predicted"]}`} />
          Predicted
        </span>
        <span className={styles["legend-item"]}>
          <span className={`${styles["legend-swatch"]} ${styles["swatch-avg"]}`} />
          All-time avg ({fmtMin(averageForever)})
        </span>
      </div>
    </div>
  );
}

// ─── Main component ─────────────────────────────────────────────────────────

interface PlaytimeStats {
  averageForever: number;
  average2Weeks: number;
  medianForever: number;
  prediction: PlaytimePrediction;
}

interface Props {
  gameId: number;
  ownPlaytimeMinutes?: number;
}

const TREND_ICON: Record<string, string> = { rising: "↑", stable: "→", declining: "↓" };
const TREND_LABEL: Record<string, string> = { rising: "Rising", stable: "Stable", declining: "Declining" };

export default function GamePlaytimeChart({ gameId, ownPlaytimeMinutes }: Props) {
  const [stats, setStats] = useState<PlaytimeStats | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetch(`/api/games/${gameId}/playtime-stats`)
      .then((r) => (r.ok ? (r.json() as Promise<PlaytimeStats>) : Promise.reject()))
      .then(setStats)
      .catch(() => setError(true));
  }, [gameId]);

  if (error) return <p className={styles.error}>Playtime data unavailable.</p>;
  if (!stats) return <p className={styles.loading}>Loading playtime data…</p>;

  const { averageForever, average2Weeks, prediction } = stats;
  const { trend, confidence, predictedNextMonth, estimatedSessionMinutes, lowActivitySignal, chartPoints } = prediction;

  return (
    <div className={styles.root}>
      {/* ── Low-activity notice ─────────────────────────────────────── */}
      {lowActivitySignal && (
        <div className={styles.notice}>
          <span className={styles["notice-icon"]}>ℹ</span>
          <span>
            The 2-week average ({fmtMin(average2Weeks)}) is unreliable here — SteamSpy
            divides it across <em>all</em> owners, including those who haven&apos;t played
            recently. The chart and prediction use the all-time average ({fmtMin(averageForever)})
            as the stable baseline instead, which better reflects actual playtime for
            active players.
          </span>
        </div>
      )}

      {/* ── Stat cards ──────────────────────────────────────────────── */}
      <div className={styles["stats-row"]}>
        <div className={styles["stat-card"]}>
          <span className={styles["stat-label"]}>All-time avg</span>
          <span className={styles["stat-value"]}>{fmtMin(averageForever)}</span>
          <span className={styles["stat-sub"]}>across all owners</span>
        </div>

        <div className={styles["stat-card"]} data-dim={lowActivitySignal || undefined}>
          <span className={styles["stat-label"]}>Last 2 weeks</span>
          <span className={styles["stat-value"]}>{fmtMin(average2Weeks)}</span>
          <span className={styles["stat-sub"]}>
            {lowActivitySignal ? "low active-player density" : "recent activity"}
          </span>
        </div>

        {ownPlaytimeMinutes != null && ownPlaytimeMinutes > 0 && (
          <div className={styles["stat-card"]}>
            <span className={styles["stat-label"]}>Your playtime</span>
            <span className={styles["stat-value"]}>{fmtMin(ownPlaytimeMinutes)}</span>
            <span className={styles["stat-sub"]}>total</span>
          </div>
        )}

        <div className={styles["stat-card"]}>
          <span className={styles["stat-label"]}>Avg session</span>
          <span className={styles["stat-value"]}>{fmtMin(estimatedSessionMinutes)}</span>
          <span className={styles["stat-sub"]}>estimated</span>
        </div>

        <div className={styles["stat-card"]}>
          <span className={styles["stat-label"]}>Prediction</span>
          <span className={styles["stat-value"]}>
            <span className={styles["trend-badge"]} data-trend={trend}>
              {TREND_ICON[trend]} {TREND_LABEL[trend]}
            </span>
          </span>
          <span className={styles["stat-sub"]}>
            {confidence}% confidence · next {fmtMin(predictedNextMonth)}
          </span>
        </div>
      </div>

      {/* ── Chart ───────────────────────────────────────────────────── */}
      <PlaytimeLineChart points={chartPoints} averageForever={averageForever} />

      {/* ── How it works ────────────────────────────────────────────── */}
      <details className={styles.explainer}>
        <summary>How does this prediction work?</summary>
        <div className={styles["explainer-body"]}>
          <p>
            Data comes from <strong>SteamSpy</strong>, which tracks two playtime figures:
          </p>
          <ul>
            <li><strong>All-time average</strong> — cumulative average across every owner since launch.</li>
            <li><strong>2-week average</strong> — same metric but only counting play sessions in the last 14 days, still divided by all owners (so inactive owners pull it down).</li>
          </ul>
          <p>
            The <strong>trend</strong> is determined by the ratio of recent ÷ all-time.
            A ratio above 1.08 is <em>Rising</em>; below 0.92 is <em>Declining</em>; otherwise <em>Stable</em>.
          </p>
          <p>
            The <strong>predicted value</strong> uses a dampened momentum model:
            the recent delta continues at 15% of its current strength, with a floor
            at 75% of the current 2-week figure so the result never trends to zero.
            When the 2-week figure is anomalously low (&lt;15% of all-time), a small
            mean-reversion is applied instead.
          </p>
          <p>
            The <strong>historical line</strong> is an estimate based on a typical game
            lifecycle — early adopters push averages up at launch, then they settle.
            Only the &quot;Recent&quot; and &quot;Predicted&quot; values come directly from the model.
          </p>
        </div>
      </details>
    </div>
  );
}
