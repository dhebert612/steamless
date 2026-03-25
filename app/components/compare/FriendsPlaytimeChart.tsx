"use client";

import { useLayoutEffect, useRef } from "react";
import * as am5 from "@amcharts/amcharts5";
import styles from "./PlaytimeByGenreChart.module.css";
import * as am5xy from "@amcharts/amcharts5/xy";
import am5themes_Animated from "@amcharts/amcharts5/themes/Animated";
import { useTheme } from "@/app/hooks/useTheme";
import {
  axisLabelFill,
  axisLabelFillSecondary,
  gridStroke,
  cursorStroke,
} from "./chartColors";

export interface FriendsPlaytimeEntry {
  label: string;
  playtimeMinutes: number;
  isYou?: boolean;
}

type PlaytimeUnit = "minutes" | "hours" | "days";

interface FriendsPlaytimeChartProps {
  data: FriendsPlaytimeEntry[];
  gameName: string | null;
  unit: PlaytimeUnit;
}

function convertMinutes(minutes: number, unit: PlaytimeUnit) {
  if (unit === "hours") return minutes / 60;
  if (unit === "days") return minutes / (60 * 24);
  return minutes;
}

function getUnitLabel(unit: PlaytimeUnit) {
  if (unit === "hours") return "h";
  if (unit === "days") return "d";
  return "min";
}

export default function FriendsPlaytimeChart({ data, gameName, unit }: FriendsPlaytimeChartProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const theme = useTheme();

  useLayoutEffect(() => {
    if (!chartRef.current || data.length === 0) return;

    const convertedData = data.map((entry) => ({
      ...entry,
      playtimeValue: convertMinutes(entry.playtimeMinutes, unit),
    }));
    const unitLabel = getUnitLabel(unit);

    const root = am5.Root.new(chartRef.current);
    root.setThemes([am5themes_Animated.new(root)]);

    const rootAny = root as { _logo?: { dispose: () => void }; logo?: { disabled?: boolean } };
    if (rootAny._logo) rootAny._logo.dispose();
    else if (rootAny.logo) rootAny.logo.disabled = true;

    const chart = root.container.children.push(
      am5xy.XYChart.new(root, {
        layout: root.verticalLayout,
        panX: false,
        panY: false,
        wheelX: "none",
        wheelY: "none",
        paddingTop: 8,
        paddingBottom: 8,
        paddingLeft: 8,
        paddingRight: 24,
      })
    );

    const yAxis = chart.yAxes.push(
      am5xy.CategoryAxis.new(root, {
        categoryField: "label",
        renderer: am5xy.AxisRendererY.new(root, {
          inversed: true,
          cellStartLocation: 0.1,
          cellEndLocation: 0.9,
          minGridDistance: 28,
        }),
      })
    );
    yAxis.get("renderer").labels.template.setAll({
      fill: am5.color(axisLabelFill(theme)),
      fontSize: 13,
    });
    yAxis.data.setAll(convertedData);

    const xAxis = chart.xAxes.push(
      am5xy.ValueAxis.new(root, {
        renderer: am5xy.AxisRendererX.new(root, {}),
        min: 0,
      })
    );
    xAxis.get("renderer").grid.template.setAll({
      stroke: am5.color(gridStroke(theme)),
      strokeOpacity: 0.4,
    });
    xAxis.get("renderer").labels.template.setAll({
      fill: am5.color(axisLabelFillSecondary(theme)),
      fontSize: 11,
    });

    const friendsTooltip = am5.Tooltip.new(root, {
      pointerOrientation: "horizontal",
      labelText: `{label}: {valueX.formatNumber('#,###.##')} ${unitLabel}`,
      background: am5.RoundedRectangle.new(root, {
        fill: am5.color(0x1e293b),
        strokeWidth: 0,
      }),
    });
    (friendsTooltip as { get: (k: string) => { set: (k: string, v: unknown) => void } | undefined }).get("label")?.set("fill", am5.color(0xe2e8f0));

    const series = chart.series.push(
      am5xy.ColumnSeries.new(root, {
        xAxis,
        yAxis,
        valueXField: "playtimeValue",
        categoryYField: "label",
        sequencedInterpolation: true,
        tooltip: friendsTooltip,
      })
    );
    series.columns.template.setAll({
      cornerRadiusBL: 6,
      cornerRadiusBR: 6,
      strokeOpacity: 0,
    });
    series.columns.template.adapters.add("fill", (_, target) => {
      const ctx = target.dataItem?.dataContext as FriendsPlaytimeEntry | undefined;
      return ctx?.isYou ? am5.color(0x22c55e) : am5.color(0x6366f1);
    });
    series.columns.template.adapters.add("fillGradient", (_, target) => {
      const ctx = target.dataItem?.dataContext as FriendsPlaytimeEntry | undefined;
      if (ctx?.isYou) {
        return am5.LinearGradient.new(root, {
          rotation: 0,
          stops: [{ color: am5.color(0x22c55e) }, { color: am5.color(0x16a34a) }],
        });
      }
      return am5.LinearGradient.new(root, {
        rotation: 0,
        stops: [{ color: am5.color(0x6366f1) }, { color: am5.color(0x4f46e5) }],
      });
    });
    series.data.setAll(convertedData);

    const cursor = am5xy.XYCursor.new(root, {});
    cursor.lineX.setAll({ stroke: am5.color(cursorStroke(theme)), strokeOpacity: 0.5, strokeDasharray: [4, 4] });
    cursor.lineY.setAll({ stroke: am5.color(cursorStroke(theme)), strokeOpacity: 0.5, strokeDasharray: [4, 4] });
    chart.set("cursor", cursor);

    return () => {
      root.dispose();
    };
  }, [data, theme, unit]);

  return (
    <div className={styles.chartWrapper} aria-label="Friends playtime comparison">
      {gameName && (
        <p className={styles.chartSubtitle} style={{ marginBottom: "0.5rem" }}>
          {gameName}
        </p>
      )}
      <div ref={chartRef} style={{ width: "100%", height: "320px" }} />
      <div className={styles.logoCover} aria-hidden />
    </div>
  );
}
