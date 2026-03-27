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

export interface GenrePlaytime {
  genre: string;
  averagePlaytimeMinutes: number;
}

export interface GenrePlaytimeFull {
  genre: string;
  averagePlaytimeMinutes: number;
  medianPlaytimeMinutes: number;
}

type PlaytimeUnit = "minutes" | "hours" | "days";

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

interface PlaytimeByGenreChartProps {
  data: GenrePlaytime[] | GenrePlaytimeFull[];
  showMedian?: boolean;
  unit?: PlaytimeUnit;
}

export default function PlaytimeByGenreChart({ data, showMedian, unit = "minutes" }: PlaytimeByGenreChartProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const theme = useTheme();
  const hasMedian = showMedian && data.length > 0 && "medianPlaytimeMinutes" in data[0];
  const unitLabel = getUnitLabel(unit);
  const convertedData = data.map((d) => ({
    ...d,
    averagePlaytimeMinutes: convertMinutes(d.averagePlaytimeMinutes, unit),
    ...("medianPlaytimeMinutes" in d
      ? { medianPlaytimeMinutes: convertMinutes((d as GenrePlaytimeFull).medianPlaytimeMinutes, unit) }
      : {}),
  }));

  useLayoutEffect(() => {
    if (!chartRef.current || convertedData.length === 0) return;

    const root = am5.Root.new(chartRef.current);
    root.setThemes([am5themes_Animated.new(root)]);

    const rootAny = root as { _logo?: { dispose: () => void }; logo?: { disabled?: boolean; dispose?: () => void } };
    if (rootAny._logo) rootAny._logo.dispose();
    else if (rootAny.logo) {
      if ("dispose" in rootAny.logo) rootAny.logo.dispose?.();
      else rootAny.logo.disabled = true;
    }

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
        categoryField: "genre",
        renderer: am5xy.AxisRendererY.new(root, {
          inversed: true,
          cellStartLocation: 0.1,
          cellEndLocation: 0.9,
          minGridDistance: 20,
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

    const tooltipLabelFill = am5.color(0xe2e8f0); // on colored backgrounds

    const avgTooltip = am5.Tooltip.new(root, {
      pointerOrientation: "horizontal",
      labelText: `{genre}: Avg {valueX} ${unitLabel}`,
      getFillFromSprite: false,
    });
    avgTooltip.get("background")?.setAll({ fill: am5.color(0x0284c7), strokeWidth: 0 });
    (avgTooltip as { get: (k: string) => { set: (k: string, v: unknown) => void } | undefined }).get("label")?.set("fill", tooltipLabelFill);

    const avgSeries = chart.series.push(
      am5xy.ColumnSeries.new(root, {
        name: "Average",
        xAxis,
        yAxis,
        valueXField: "averagePlaytimeMinutes",
        categoryYField: "genre",
        sequencedInterpolation: true,
        clustered: hasMedian,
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
    avgSeries.data.setAll(convertedData);

    if (hasMedian) {
      const medTooltip = am5.Tooltip.new(root, {
        pointerOrientation: "horizontal",
        labelText: `{genre}: Median {valueX} ${unitLabel}`,
        getFillFromSprite: false,
      });
      medTooltip.get("background")?.setAll({ fill: am5.color(0x7c3aed), strokeWidth: 0 });
      (medTooltip as { get: (k: string) => { set: (k: string, v: unknown) => void } | undefined }).get("label")?.set("fill", tooltipLabelFill);

      const medSeries = chart.series.push(
        am5xy.ColumnSeries.new(root, {
          name: "Median",
          xAxis,
          yAxis,
          valueXField: "medianPlaytimeMinutes",
          categoryYField: "genre",
          sequencedInterpolation: true,
          clustered: true,
          tooltip: medTooltip,
        })
      );
      medSeries.columns.template.setAll({
        cornerRadiusBL: 6,
        cornerRadiusBR: 6,
        strokeOpacity: 0,
        fillGradient: am5.LinearGradient.new(root, {
          rotation: 0,
          stops: [
            { color: am5.color(0x8b5cf6) },
            { color: am5.color(0x7c3aed) },
          ],
        }),
      });
      medSeries.data.setAll(convertedData);
    }

    const cursor = am5xy.XYCursor.new(root, {});
    cursor.lineX.setAll({ stroke: am5.color(cursorStroke(theme)), strokeOpacity: 0.5, strokeDasharray: [4, 4] });
    cursor.lineY.setAll({ stroke: am5.color(cursorStroke(theme)), strokeOpacity: 0.5, strokeDasharray: [4, 4] });
    chart.set("cursor", cursor);

    const legend = chart.children.push(
      am5.Legend.new(root, {
        centerX: am5.percent(50),
        x: am5.percent(50),
        layout: root.horizontalLayout,
      })
    );
    legend.labels.template.set("fill", am5.color(legendLabelFill(theme)));
    legend.data.setAll(chart.series.values);

    return () => {
      root.dispose();
    };
  }, [convertedData, hasMedian, theme, unitLabel]);

  return (
    <div className={styles['chart-wrapper']} aria-label="Playtime by genre chart">
      <div ref={chartRef} style={{ width: "100%", height: "420px" }} />
      <div className={styles['logo-cover']} aria-hidden />
    </div>
  );
}
