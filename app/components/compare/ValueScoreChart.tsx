"use client";

import { useLayoutEffect, useRef } from "react";
import * as am5 from "@amcharts/amcharts5";
import styles from "./PlaytimeByGenreChart.module.css";
import * as am5xy from "@amcharts/amcharts5/xy";
import am5themes_Animated from "@amcharts/amcharts5/themes/Animated";
import { useTheme } from "@/app/hooks/useTheme";
import { useCurrencyRates, formatPrice } from "@/app/hooks/useCurrencyRates";
import {
  axisLabelFill,
  axisLabelFillSecondary,
  gridStroke,
  cursorStroke,
} from "./chartColors";

export interface ValueScoreGame {
  appId: number;
  name: string;
  priceDollars: number;
  averagePlaytimeMinutes: number;
  hoursPerDollar: number;
  /** Price in USD per hour of playtime */
  costPerHour?: number;
}

interface ValueScoreChartProps {
  data: ValueScoreGame[];
}

export default function ValueScoreChart({ data }: ValueScoreChartProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const theme = useTheme();
  const { iso, rate } = useCurrencyRates();

  useLayoutEffect(() => {
    if (!chartRef.current || data.length === 0) return;

    const chartData = data
      .map((d) => {
        const hours = d.averagePlaytimeMinutes / 60;
        const cph = hours > 0 ? d.priceDollars / hours : 0;
        const barValue = cph > 0 ? (1 / cph) * 100 : 0;
        return {
          ...d,
          nameShort: d.name.length > 28 ? d.name.slice(0, 25) + "…" : d.name,
          barValue,
          costPerHourFormatted: formatPrice(cph, iso, rate),
          priceFormatted: formatPrice(d.priceDollars, iso, rate),
        };
      })
      .sort((a, b) => b.barValue - a.barValue);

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
        paddingBottom: 60,
        paddingLeft: 8,
        paddingRight: 24,
      })
    );

    const xAxis = chart.xAxes.push(
      am5xy.CategoryAxis.new(root, {
        categoryField: "nameShort",
        renderer: am5xy.AxisRendererX.new(root, {
          cellStartLocation: 0.1,
          cellEndLocation: 0.9,
          minGridDistance: 40,
        }),
      })
    );
    xAxis.get("renderer").labels.template.setAll({
      fill: am5.color(axisLabelFill(theme)),
      fontSize: 11,
      rotation: -45,
      centerY: am5.p50,
      centerX: am5.p100,
      paddingRight: 4,
    });
    xAxis.data.setAll(chartData);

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
    yAxis.get("renderer").labels.template.adapters.add("text", (text) => {
      return text ? text + "%" : text;
    });

    const valueTooltip = am5.Tooltip.new(root, {
      pointerOrientation: "vertical",
      labelText: "{name}\n{costPerHourFormatted}/h · {priceFormatted}",
      getFillFromSprite: false,
    });
    valueTooltip.get("background")?.setAll({ fill: am5.color(0xd97706), strokeWidth: 0 });
    (valueTooltip as { get: (k: string) => { set: (k: string, v: unknown) => void } | undefined }).get("label")?.set("fill", am5.color(0xe2e8f0));

    const series = chart.series.push(
      am5xy.ColumnSeries.new(root, {
        xAxis,
        yAxis,
        valueYField: "barValue",
        categoryXField: "nameShort",
        sequencedInterpolation: true,
        tooltip: valueTooltip,
      })
    );
    series.columns.template.setAll({
      cornerRadiusTL: 6,
      cornerRadiusTR: 6,
      strokeOpacity: 0,
      fillGradient: am5.LinearGradient.new(root, {
        rotation: 90,
        stops: [
          { color: am5.color(0xf59e0b) },
          { color: am5.color(0xd97706) },
        ],
      }),
    });
    series.data.setAll(chartData);

    const cursor = am5xy.XYCursor.new(root, {});
    cursor.lineX.setAll({ stroke: am5.color(cursorStroke(theme)), strokeOpacity: 0.5, strokeDasharray: [4, 4] });
    cursor.lineY.setAll({ stroke: am5.color(cursorStroke(theme)), strokeOpacity: 0.5, strokeDasharray: [4, 4] });
    chart.set("cursor", cursor);

    return () => {
      root.dispose();
    };
  }, [data, theme, iso, rate]);

  return (
    <div className={styles.chartWrapper} aria-label="Best value games (value score)">
      <div ref={chartRef} style={{ width: "100%", height: "520px" }} />
      <div className={styles.logoCover} aria-hidden />
    </div>
  );
}
