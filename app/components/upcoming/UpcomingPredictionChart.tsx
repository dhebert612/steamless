'use client';

import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Filler,
  ChartOptions,
} from 'chart.js';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Filler);

type ChartVariant = 'full' | 'twoWeek';

interface UpcomingPredictionChartProps {
  peakValue: number;
  releaseDate: string;
  variant?: ChartVariant;
  label?: string;
  valueFormatter?: (value: number) => string;
}

interface CurvePoint {
  day: number;
  value: number;
}

const WINDOW = { start: 0, end: 30 };

function logisticValue(day: number, k: number, x0: number): number {
  return 1 / (1 + Math.exp(-k * (day - x0)));
}

function buildReleaseCurve(peak: number): CurvePoint[] {
  const points: CurvePoint[] = [];
  const peakDay = 1;
  const peakHoldDays = 2;
  const riseMid = -3;
  const riseK = 0.6;
  const decayRate = 0.12;
  const riseAtPeak = logisticValue(peakDay, riseK, riseMid);
  const riseScale = riseAtPeak > 0 ? peak / riseAtPeak : 0;
  const decayStartDay = peakDay + peakHoldDays;

  for (let day = WINDOW.start; day <= WINDOW.end; day += 1) {
    if (day <= peakDay) {
      const value = logisticValue(day, riseK, riseMid) * riseScale;
      points.push({ day, value: Math.max(0, value) });
    } else if (day <= decayStartDay) {
      points.push({ day, value: peak });
    } else {
      const value = peak * Math.exp(-decayRate * (day - decayStartDay));
      points.push({ day, value: Math.max(0, value) });
    }
  }

  return points;
}

function formatDateLabel(releaseDate: Date | null, dayOffset: number): string {
  if (!releaseDate) {
    return dayOffset > 0 ? `+${dayOffset}d` : `${dayOffset}d`;
  }

  const labelDate = new Date(releaseDate);
  labelDate.setDate(labelDate.getDate() + dayOffset);
  const month = String(labelDate.getMonth() + 1).padStart(2, '0');
  const day = String(labelDate.getDate()).padStart(2, '0');
  return `${month}-${day}`;
}

export default function UpcomingPredictionChart({
  peakValue,
  releaseDate,
  variant = 'full',
  label = 'Predicted players',
  valueFormatter,
}: UpcomingPredictionChartProps) {
  const safePeak = Number.isFinite(peakValue) ? Math.max(0, peakValue) : 0;
  const curve = buildReleaseCurve(safePeak);
  const releaseDateObj = releaseDate ? new Date(releaseDate) : null;
  const hasValidDate = releaseDateObj && !Number.isNaN(releaseDateObj.getTime());

  const filteredCurve =
    variant === 'twoWeek'
      ? curve.filter((point) => point.day >= 0 && point.day <= 14)
      : curve;

  const labels = filteredCurve.map((point) =>
    formatDateLabel(hasValidDate ? releaseDateObj : null, point.day)
  );
  const dataPoints = filteredCurve.map((point) => Math.round(point.value));

  const data = {
    labels,
    datasets: [
      {
        label,
        data: dataPoints,
        borderColor: variant === 'twoWeek' ? '#f59e0b' : '#3b82f6',
        backgroundColor: variant === 'twoWeek' ? 'rgba(245, 158, 11, 0.15)' : 'rgba(59, 130, 246, 0.15)',
        fill: true,
        tension: 0.35,
        pointRadius: 0,
        pointHoverRadius: 3,
        borderWidth: 2,
      },
    ],
  };

  const options: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (context) => {
            const value = context.parsed.y ?? 0;
            const formatted = valueFormatter
              ? valueFormatter(value)
              : Math.round(value).toLocaleString();
            return `${label}: ${formatted}`;
          },
        },
      },
    },
    scales: {
      x: {
        grid: { color: 'rgba(148, 163, 184, 0.2)' },
        ticks: { color: '#94a3b8', maxRotation: 0 },
      },
      y: {
        beginAtZero: true,
        grid: { color: 'rgba(148, 163, 184, 0.2)' },
        ticks: { color: '#94a3b8' },
      },
    },
  };

  return <Line data={data} options={options} />;
}
