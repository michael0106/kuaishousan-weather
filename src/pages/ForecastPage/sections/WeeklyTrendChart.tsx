import { useTheme } from 'next-themes';
import { useMemo } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CHART_COLORS } from '@/lib/chart-colors';
import { getWeatherMeta, roundTemperature } from '@/lib/weather';
import type { TemperatureMode } from '@/types/snapshot';
import type { IDailyPoint } from '@/types/weather';

interface WeeklyTrendChartProps {
  daily: IDailyPoint[];
  tempMode: TemperatureMode;
}

interface IWeeklyDatum {
  dayLabel: string;
  dateLabel: string;
  max: number;
  min: number;
  avg: number;
  precipitationProbability: number;
  precipitationSum: number;
  weatherCode: number;
}

interface WeeklyTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: IWeeklyDatum }>;
}

function WeeklyTooltip({ active, payload }: WeeklyTooltipProps) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  const meta = getWeatherMeta(point.weatherCode, true);
  return (
    <div className="rounded-xl border border-border bg-popover px-3.5 py-2.5 shadow-xl backdrop-blur">
      <p className="font-display text-sm font-semibold tracking-normal text-foreground">
        {point.dayLabel} · {point.dateLabel} · {meta.label}
      </p>
      <div className="mt-2 space-y-1 text-xs">
        <p className="flex items-center justify-between gap-6">
          <span className="text-muted-foreground">最高</span>
          <span className="font-display text-sm font-semibold text-chart-2">{roundTemperature(point.max)}°</span>
        </p>
        <p className="flex items-center justify-between gap-6">
          <span className="text-muted-foreground">均温</span>
          <span className="font-display text-sm font-semibold text-accent-text">{roundTemperature(point.avg)}°</span>
        </p>
        <p className="flex items-center justify-between gap-6">
          <span className="text-muted-foreground">最低</span>
          <span className="font-display text-sm font-semibold text-chart-3">{roundTemperature(point.min)}°</span>
        </p>
        <p className="flex items-center justify-between gap-6">
          <span className="text-muted-foreground">降水概率 / 量</span>
          <span className="font-display text-sm font-semibold">
            {point.precipitationProbability}% · {point.precipitationSum.toFixed(1)} mm
          </span>
        </p>
      </div>
    </div>
  );
}

export default function WeeklyTrendChart({ daily, tempMode }: WeeklyTrendChartProps) {
  useTheme();
  const data = useMemo<IWeeklyDatum[]>(
    () =>
      daily.map((day) => ({
        dayLabel: day.dayLabel,
        dateLabel: day.dateLabel,
        max: tempMode === 'feels' ? day.apparentMax : day.max,
        min: tempMode === 'feels' ? day.apparentMin : day.min,
        avg: tempMode === 'feels' ? day.apparentAvg : day.avg,
        precipitationProbability: day.precipitationProbability,
        precipitationSum: day.precipitationSum,
        weatherCode: day.weatherCode,
      })),
    [daily, tempMode],
  );

  if (data.length === 0) return null;
  const minValue = Math.min(...data.map((day) => day.min));
  const maxValue = Math.max(...data.map((day) => day.max));
  const showZero = minValue <= 0 && maxValue >= 0;

  return (
    <div
      className="h-[250px] w-full min-w-0 sm:h-[280px]"
      role="img"
      aria-label="未来 7 天最高、均温与最低温度趋势图"
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 16, right: 8, left: -10, bottom: 0 }}>
          <CartesianGrid stroke={CHART_COLORS.grid} vertical={false} />
          <XAxis
            dataKey="dayLabel"
            axisLine={false}
            tickLine={false}
            tick={{ fill: CHART_COLORS.muted, fontSize: 11 }}
            tickMargin={10}
          />
          <YAxis
            width={42}
            axisLine={false}
            tickLine={false}
            tick={{ fill: CHART_COLORS.muted, fontSize: 10 }}
            tickFormatter={(value: number) => `${value}°`}
          />
          {showZero ? (
            <ReferenceLine y={0} stroke={CHART_COLORS.chart3} strokeOpacity={0.35} strokeDasharray="4 5" />
          ) : null}
          <Tooltip
            content={<WeeklyTooltip />}
            cursor={{ stroke: CHART_COLORS.border, strokeWidth: 1 }}
          />
          <Line
            type="monotone"
            dataKey="max"
            name="最高"
            stroke={CHART_COLORS.chart2}
            strokeWidth={2}
            dot={{ r: 2.5, fill: CHART_COLORS.chart2, strokeWidth: 0 }}
            activeDot={{ r: 4 }}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="avg"
            name="均温"
            stroke={CHART_COLORS.chart1}
            strokeWidth={2.6}
            dot={{ r: 2.5, fill: CHART_COLORS.chart1, strokeWidth: 0 }}
            activeDot={{ r: 4.5 }}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="min"
            name="最低"
            stroke={CHART_COLORS.chart3}
            strokeWidth={2}
            dot={{ r: 2.5, fill: CHART_COLORS.chart3, strokeWidth: 0 }}
            activeDot={{ r: 4 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}