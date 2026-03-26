"use client";

import { useLayoutEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import * as am5 from "@amcharts/amcharts5";
import styles from "./PlaytimeByGenreChart.module.css";
import * as am5xy from "@amcharts/amcharts5/xy";
import am5themes_Animated from "@amcharts/amcharts5/themes/Animated";
import { useTheme } from "@/app/hooks/useTheme";
import { useCurrencyRates, formatPrice } from "@/app/hooks/useCurrencyRates";
import {
  axisLabelFillSecondary,
  gridStroke,
  cursorStroke,
} from "./chartColors";

export interface PricePlaytimeEntry {
  appId: number;
  name: string;
  priceDollars: number;
  playtimeHours: number;
}

interface PricePlaytimeChartProps {
  data: PricePlaytimeEntry[];
}

export default function PricePlaytimeChart({ data }: PricePlaytimeChartProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const theme = useTheme();
  const router = useRouter();
  const { iso, rate } = useCurrencyRates();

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
        panX: true,
        panY: true,
        wheelX: "zoomX",
        wheelY: "zoomY",
        pinchZoomX: true,
        pinchZoomY: true,
        paddingTop: 8,
        paddingBottom: 8,
        paddingLeft: 8,
        paddingRight: 24,
      })
    );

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

    const series = chart.series.push(
      am5xy.LineSeries.new(root, {
        xAxis,
        yAxis,
        valueXField: "priceDollars",
        valueYField: "playtimeHours",
        /** No line between points — avoids one long path through all dots at the same price. */
        connect: false,
      })
    );

    series.strokes.template.setAll({ strokeOpacity: 0 });

    series.bullets.push((root, _series, dataItem) => {
      const circle = am5.Circle.new(root, {
        radius: 7,
        fill: am5.color(0x0ea5e9),
        stroke: am5.color(0x0284c7),
        strokeWidth: 2,
        cursorOverStyle: "pointer",
        /** Non-empty so AmCharts enables hover tooltips; body comes from the adapter below. */
        tooltipText: " ",
      });
      circle.adapters.add("tooltipText", () => {
        const ctx = dataItem.dataContext as {
          name?: string;
          priceFormatted?: string;
          playtimeLabel?: string;
        };
        if (!ctx?.name) return "";
        return `${ctx.name}\n${ctx.priceFormatted ?? ""} · ${ctx.playtimeLabel ?? ""} hours`;
      });
      circle.events.on("pointerover", () => {
        const tip = circle.get("tooltip");
        tip?.get("background")?.setAll({ fill: am5.color(0x0ea5e9), strokeWidth: 0 });
        tip?.set("pointerOrientation", "horizontal");
        (tip as { get?: (k: string) => { set: (k: string, v: unknown) => void } | undefined })?.get?.(
          "label"
        )?.set("fill", tooltipLabelFill);
      });
      const dataContext = dataItem.dataContext as PricePlaytimeEntry | undefined;
      circle.events.on("click", () => {
        const appId = dataContext?.appId;
        if (appId) router.push(`/games/${appId}`);
      });
      return am5.Bullet.new(root, {
        sprite: circle,
      });
    });

    const dataWithLabels = data.map((d) => ({
      ...d,
      priceDollars: d.priceDollars * rate,
      priceFormatted: formatPrice(d.priceDollars, iso, rate),
      playtimeLabel: d.playtimeHours.toFixed(1),
    }));
    series.data.setAll(dataWithLabels);

    /** No snapToSeries — it can steal hover from bullets; dots use their own tooltips. */
    const cursor = am5xy.XYCursor.new(root, {});
    cursor.lineX.setAll({ stroke: am5.color(cursorStroke(theme)), strokeOpacity: 0.5, strokeDasharray: [4, 4] });
    cursor.lineY.setAll({ stroke: am5.color(cursorStroke(theme)), strokeOpacity: 0.5, strokeDasharray: [4, 4] });
    chart.set("cursor", cursor);

    return () => {
      root.dispose();
    };
  }, [data, theme, router, iso, rate]);

  return (
    <div className={styles.chartWrapper} aria-label="Price vs playtime scatter">
      <div ref={chartRef} style={{ width: "100%", height: "400px" }} />
      <div className={styles.logoCover} aria-hidden />
    </div>
  );
}
