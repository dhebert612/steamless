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
  legendLabelFill,
  gridStroke,
  cursorStroke,
} from "./chartColors";

export interface PersonalVsSteamSpyEntry {
  appId: number;
  name: string;
  yourPlaytimeMinutes: number;
  steamSpyAverageMinutes: number | null;
}

type PlaytimeUnit = "minutes" | "hours" | "days";

interface PersonalVsSteamSpyChartProps {
  data: PersonalVsSteamSpyEntry[];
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

export default function PersonalVsSteamSpyChart({ data, unit }: PersonalVsSteamSpyChartProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const theme = useTheme();

  useLayoutEffect(() => {
    if (!chartRef.current || data.length === 0) return;

    const unitLabel = getUnitLabel(unit);
    const chartData = data.map((d) => ({
      ...d,
      nameShort: d.name.length > 25 ? d.name.slice(0, 22) + "…" : d.name,
      yourPlaytimeValue: convertMinutes(d.yourPlaytimeMinutes, unit),
      steamSpyAverageValue:
        d.steamSpyAverageMinutes === null ? null : convertMinutes(d.steamSpyAverageMinutes, unit),
    }));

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
        categoryField: "nameShort",
        renderer: am5xy.AxisRendererY.new(root, {
          inversed: true,
          cellStartLocation: 0.1,
          cellEndLocation: 0.9,
          minGridDistance: 24,
        }),
      })
    );
    yAxis.get("renderer").labels.template.setAll({
      fill: am5.color(axisLabelFill(theme)),
      fontSize: 12,
    });
    yAxis.data.setAll(chartData);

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

    const tooltipLabelFill = am5.color(0xe2e8f0);

    const yourTooltip = am5.Tooltip.new(root, {
      pointerOrientation: "horizontal",
      labelText: `{name}\nYou: {valueX.formatNumber('#,###.##')} ${unitLabel}`,
      getFillFromSprite: false,
    });
    yourTooltip.get("background")?.setAll({ fill: am5.color(0x16a34a), strokeWidth: 0 });
    (yourTooltip as { get: (k: string) => { set: (k: string, v: unknown) => void } | undefined }).get("label")?.set("fill", tooltipLabelFill);

    const yourSeries = chart.series.push(
      am5xy.ColumnSeries.new(root, {
        name: "Your playtime",
        xAxis,
        yAxis,
        valueXField: "yourPlaytimeValue",
        categoryYField: "nameShort",
        sequencedInterpolation: true,
        clustered: true,
        tooltip: yourTooltip,
      })
    );
    yourSeries.columns.template.setAll({
      cornerRadiusBL: 6,
      cornerRadiusBR: 6,
      strokeOpacity: 0,
      fillGradient: am5.LinearGradient.new(root, {
        rotation: 0,
        stops: [
          { color: am5.color(0x22c55e) },
          { color: am5.color(0x16a34a) },
        ],
      }),
    });
    yourSeries.data.setAll(chartData);

    const avgTooltip = am5.Tooltip.new(root, {
      pointerOrientation: "horizontal",
      labelText: `{name}\nSteamSpy avg: {valueX.formatNumber('#,###.##')} ${unitLabel}`,
      getFillFromSprite: false,
    });
    avgTooltip.get("background")?.setAll({ fill: am5.color(0x64748b), strokeWidth: 0 });
    (avgTooltip as { get: (k: string) => { set: (k: string, v: unknown) => void } | undefined }).get("label")?.set("fill", tooltipLabelFill);

    const avgSeries = chart.series.push(
      am5xy.ColumnSeries.new(root, {
        name: "SteamSpy average",
        xAxis,
        yAxis,
        valueXField: "steamSpyAverageValue",
        categoryYField: "nameShort",
        sequencedInterpolation: true,
        clustered: true,
        tooltip: avgTooltip,
      })
    );
    avgSeries.columns.template.setAll({
      cornerRadiusBL: 6,
      cornerRadiusBR: 6,
      strokeOpacity: 0,
      fillGradient: am5.LinearGradient.new(root, {
        rotation: 0,
        stops: [
          { color: am5.color(0x0ea5e9) },
          { color: am5.color(0x0284c7) },
        ],
      }),
    });
    avgSeries.data.setAll(
      chartData.map((d) => ({
        ...d,
        steamSpyAverageValue: d.steamSpyAverageValue ?? 0,
      }))
    );

    const cursor = am5xy.XYCursor.new(root, {});
    cursor.lineX.setAll({ stroke: am5.color(cursorStroke(theme)), strokeOpacity: 0.5, strokeDasharray: [4, 4] });
    cursor.lineY.setAll({ stroke: am5.color(cursorStroke(theme)), strokeOpacity: 0.5, strokeDasharray: [4, 4] });
    chart.set("cursor", cursor);

    const legend = chart.children.push(
      am5.Legend.new(root, {
        centerX: am5.percent(50),
        x: am5.percent(50),
        layout: root.horizontalLayout,
        nameField: "name",
        fillField: "fill",
        strokeField: "stroke",
      })
    );
    legend.labels.template.set("fill", am5.color(legendLabelFill(theme)));
    legend.data.setAll([
      { name: "Your playtime", fill: am5.color(0x22c55e), stroke: am5.color(0x22c55e) },
      { name: "SteamSpy average", fill: am5.color(0x0ea5e9), stroke: am5.color(0x0ea5e9) },
    ]);

    return () => {
      root.dispose();
    };
  }, [data, theme, unit]);

  return (
    <div className={styles.chartWrapper} aria-label="Your playtime vs SteamSpy average">
      <div ref={chartRef} style={{ width: "100%", height: "400px" }} />
      <div className={styles.logoCover} aria-hidden />
    </div>
  );
}
