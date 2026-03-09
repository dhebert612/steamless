"use client";

import { useLayoutEffect, useRef } from "react";
import * as am5 from "@amcharts/amcharts5";
import styles from "./PlaytimeByGenreChart.module.css";
import * as am5percent from "@amcharts/amcharts5/percent";
import am5themes_Animated from "@amcharts/amcharts5/themes/Animated";
import { useTheme } from "@/app/hooks/useTheme";
import { legendLabelFill, pieLabelFill, pieTickStroke } from "./chartColors";

export interface GenreCount {
  genre: string;
  count: number;
}

interface GenreDistributionChartProps {
  data: GenreCount[];
}

export default function GenreDistributionChart({ data }: GenreDistributionChartProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const theme = useTheme();

  useLayoutEffect(() => {
    if (!chartRef.current || data.length === 0) return;

    // Limit to top 8 slices, group rest as "Other" to prevent label overflow
    const MAX_SLICES = 8;
    let chartData: GenreCount[];
    if (data.length > MAX_SLICES) {
      const topSlices = data.slice(0, MAX_SLICES - 1);
      const otherTotal = data.slice(MAX_SLICES - 1).reduce((sum, d) => sum + d.count, 0);
      chartData = [...topSlices, { genre: "Other", count: otherTotal }];
    } else {
      chartData = data;
    }

    const root = am5.Root.new(chartRef.current);
    root.setThemes([am5themes_Animated.new(root)]);

    const rootAny = root as { _logo?: { dispose: () => void }; logo?: { disabled?: boolean } };
    if (rootAny._logo) rootAny._logo.dispose();
    else if (rootAny.logo) rootAny.logo.disabled = true;

    const chart = root.container.children.push(
      am5percent.PieChart.new(root, {
        layout: root.verticalLayout,
        paddingTop: 8,
        paddingBottom: 8,
        paddingLeft: 8,
        paddingRight: 8,
      })
    );

    const pieTooltip = am5.Tooltip.new(root, {
      labelText: "{genre}: {value} games",
      background: am5.RoundedRectangle.new(root, {
        fill: am5.color(0x1e293b),
        strokeWidth: 0,
      }),
    });
    (pieTooltip as { get: (k: string) => { set: (k: string, v: unknown) => void } | undefined }).get("label")?.set("fill", am5.color(0xe2e8f0));

    const series = chart.series.push(
      am5percent.PieSeries.new(root, {
        valueField: "count",
        categoryField: "genre",
        sequencedInterpolation: true,
        tooltip: pieTooltip,
      })
    );
    series.slices.template.setAll({
      cornerRadius: 6,
      strokeWidth: 2,
      stroke: am5.color(0x0f172a),
    });
    series.labels.template.setAll({
      fill: am5.color(pieLabelFill(theme)),
      fontSize: 12,
      oversizedBehavior: "hide",
      text: "{category}: {valuePercentTotal.formatNumber('#.0')}%",
    });
    series.ticks.template.setAll({
      stroke: am5.color(pieTickStroke(theme)),
    });
    series.data.setAll(chartData);

    series.set(
      "colors",
      am5.ColorSet.new(root, {
        colors: [
          am5.color(0x0ea5e9),
          am5.color(0x22c55e),
          am5.color(0xeab308),
          am5.color(0xf97316),
          am5.color(0x8b5cf6),
          am5.color(0xec4899),
          am5.color(0x14b8a6),
          am5.color(0x6366f1),
        ],
      })
    );

    const legend = chart.children.push(
      am5.Legend.new(root, {
        centerX: am5.percent(50),
        x: am5.percent(50),
        layout: root.gridLayout,
        marginTop: 10,
      })
    );
    legend.labels.template.setAll({
      fill: am5.color(legendLabelFill(theme)),
      fontSize: 12,
    });
    legend.valueLabels.template.setAll({
      fill: am5.color(legendLabelFill(theme)),
      fontSize: 12,
    });
    legend.data.setAll(series.dataItems);

    return () => {
      root.dispose();
    };
  }, [data, theme]);

  return (
    <div className={styles.chartWrapper} aria-label="Genre distribution in catalog">
      <div ref={chartRef} style={{ width: "100%", height: "380px" }} />
      <div className={styles.logoCover} aria-hidden />
    </div>
  );
}
