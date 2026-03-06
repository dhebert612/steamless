"use client";

import { useLayoutEffect, useRef } from "react";
import * as am5 from "@amcharts/amcharts5";
import styles from "./PlaytimeByGenreChart.module.css";
import * as am5xy from "@amcharts/amcharts5/xy";
import am5themes_Animated from "@amcharts/amcharts5/themes/Animated";
import { useTheme } from "@/app/hooks/useTheme";
import {
  axisLabelFillSecondary,
  gridStroke,
  cursorStroke,
} from "./chartColors";

export interface BacklogAgeEntry {
  year: number;
  count: number;
}

interface BacklogAgeChartProps {
  data: BacklogAgeEntry[];
}

export default function BacklogAgeChart({ data }: BacklogAgeChartProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const theme = useTheme();

  useLayoutEffect(() => {
    if (!chartRef.current || data.length === 0) return;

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

    root.numberFormatter.set("numberFormat", "#");

    const xAxis = chart.xAxes.push(
      am5xy.ValueAxis.new(root, {
        renderer: am5xy.AxisRendererX.new(root, {}),
        min: data[0]?.year ?? 0,
        max: data[data.length - 1]?.year ?? new Date().getFullYear(),
        strictMinMax: true,
        numberFormat: "#",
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

    const yAxis = chart.yAxes.push(
      am5xy.ValueAxis.new(root, {
        renderer: am5xy.AxisRendererY.new(root, {}),
        min: 0,
      })
    );
    yAxis.get("renderer").grid.template.setAll({
      stroke: am5.color(gridStroke(theme)),
      strokeOpacity: 0.4,
    });
    yAxis.get("renderer").labels.template.setAll({
      fill: am5.color(axisLabelFillSecondary(theme)),
      fontSize: 11,
    });

    const tooltipLabelFill = am5.color(0xe2e8f0);
    const tooltip = am5.Tooltip.new(root, {
      pointerOrientation: "horizontal",
      labelText: "{year}: {valueY} games",
      getFillFromSprite: false,
    });
    tooltip.get("background")?.setAll({ fill: am5.color(0xf97316), strokeWidth: 0 });
    (tooltip as { get: (k: string) => { set: (k: string, v: unknown) => void } | undefined }).get("label")?.set("fill", tooltipLabelFill);

    const series = chart.series.push(
      am5xy.LineSeries.new(root, {
        xAxis,
        yAxis,
        valueXField: "year",
        valueYField: "count",
        tooltip,
      })
    );

    series.strokes.template.setAll({
      stroke: am5.color(0xf97316),
      strokeWidth: 2,
    });

    series.bullets.push(() => {
      const circle = am5.Circle.new(root, {
        radius: 4,
        fill: am5.color(0xf97316),
        stroke: am5.color(0xea580c),
      });
      return am5.Bullet.new(root, {
        sprite: circle,
      });
    });

    series.data.setAll(data);

    const cursor = am5xy.XYCursor.new(root, {});
    cursor.lineX.setAll({ stroke: am5.color(cursorStroke(theme)), strokeOpacity: 0.5, strokeDasharray: [4, 4] });
    cursor.lineY.setAll({ stroke: am5.color(cursorStroke(theme)), strokeOpacity: 0.5, strokeDasharray: [4, 4] });
    chart.set("cursor", cursor);

    return () => {
      root.dispose();
    };
  }, [data, theme]);

  return (
    <div className={styles.chartWrapper} aria-label="Games by release year">
      <div ref={chartRef} style={{ width: "100%", height: "320px" }} />
      <div className={styles.logoCover} aria-hidden />
    </div>
  );
}
