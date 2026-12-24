import { useTheme } from 'next-themes';
import { useMemo } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CHART_COLORS } from '@/lib/chart-colors';
import { getWeatherMeta, roundTemperature } from '@/lib/weather';
import type { IConsensusPoint, TemperatureMode } from '@/types/snapshot';
import type { IHourlyPoint } from '@/types/weather';

interface HourlyTrendChartProps {
  points: IHourlyPoint[];
  tempMode: TemperatureMode;
  consensus: IConsensusPoint[];
  showConsensus?: boolean;
}

interface IHourlyChartDatum {
  time: string;
  hourLabel: string;
  dayLabel: string;
  temperature: number;
  apparentTemperature: number;
  primary: number;
  consensus: number | null;
  probability: number;
  windSpeed: number;
  weatherCode: number;
  isDay: boolean;
}

interface HourlyTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: IHourlyChartDatum }>;
  tempMode: TemperatureMode;
  showConsensus: boolean;
}

function formatTimeTick(value: string): string {
  const hour = value.slice(11, 16);
  if (hour === '00:00') {
    return `${Number(value.slice(5, 7))}/${Number(value.slice(8, 10))}`;
  }
  return hour;
}

function HourlyTooltip({ active, payload, tempMode, showConsensus }: HourlyTooltipProps) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  const meta = getWeatherMeta(point.weatherCode, point.isDay);
  return (
    <div className="rounded-xl border border-border bg-popover px-3.5 py-2.5 shadow-xl backdrop-blur">
      <p className="font-display text-sm font-semibold tracking-normal text-foreground">
        {point.dayLabel} {point.hourLabel} · {meta.label}
      </p>
      <div className="mt-2 space-y-1 text-xs">
        <p className="flex items-center justify-between gap-6">
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <span className="size-2 rounded-full" style={{ backgroundColor: CHART_COLORS.chart1 }} />
            {tempMode === 'feels' ? '体感温度' : '气温（主预报）'}
          </span>
          <span className="font-display text-sm font-semibold">{roundTemperature(point.primary)}°</span>
        </p>
        {showConsensus ? (
          <p className="flex items-center justify-between gap-6">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span className="size-2 rounded-full" style={{ backgroundColor: CHART_COLORS.chart2 }} />
              独立共识
            </span>
            <span className="font-display text-sm font-semibold">
              {point.consensus === null ? '—' : `${roundTemperature(point.consensus)}°`}
            </span>
          </p>
        ) : null}
        <p className="flex items-center justify-between gap-6">
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <span className="size-2 rounded-full" style={{ backgroundColor: CHART_COLORS.chart3 }} />
            降水概率
          </span>
          <span className="font-display text-sm font-semibold">{point.probability}%</span>
        </p>
        <p className="flex items-center justify-between gap-6">
          <span className="text-muted-foreground">{tempMode === 'feels' ? '气温' : '体感温度'}</span>
          <span className="font-display text-sm font-semibold">
            {roundTemperature(tempMode === 'feels' ? point.temperature : point.apparentTemperature)}°
          </span>
        </p>
        <p className="flex items-center justify-between gap-6">
          <span className="text-muted-foreground">风速</span>
          <span className="font-display text-sm font-semibold">{Math.round(point.windSpeed)} km/h</span>
        </p>
      </div>
    </div>
  );
}

export default function HourlyTrendChart({
  points,
  tempMode,
  consensus,
  showConsensus = true,
}: HourlyTrendChartProps) {
  useTheme();
  const chartData = useMemo<IHourlyChartDatum[]>(() => {
    const consensusMap = new Map<number, IConsensusPoint>();
    for (const point of consensus) consensusMap.set(Math.round(point.epoch / 1000), point);
    return points.map((hour) => {
      const match = consensusMap.get(Math.round(hour.epoch / 1000));
      return {
        time: hour.time,
        hourLabel: hour.hourLabel,
        dayLabel: hour.dayLabel,
        temperature: hour.temperature,
        apparentTemperature: hour.apparentTemperature,
        primary: tempMode === 'feels' ? hour.apparentTemperature : hour.temperature,
        consensus: match ? (tempMode === 'feels' ? match.feelsLike : match.temp) : null,
        probability: hour.probability,
        windSpeed: hour.windSpeed,
        weatherCode: hour.weatherCode,
        isDay: hour.isDay,
      };
    });
  }, [points, tempMode, consensus]);

  return (
    <div className="h-[250px] w-full min-w-0 sm:h-[280px]" role="img" aria-label="逐小时气温、独立模式共识与降水概率趋势图">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={chartData} margin={{ top: 14, right: 2, left: -12, bottom: 0 }}>
          <CartesianGrid stroke={CHART_COLORS.grid} vertical={false} />
          <XAxis
            dataKey="time"
            interval={points.length <= 12 ? 1 : 5}
            tickFormatter={formatTimeTick}
            axisLine={false}
            tickLine={false}
            tick={{ fill: CHART_COLORS.muted, fontSize: 11 }}
            tickMargin={10}
          />
          <YAxis
            yAxisId="temp"
            width={42}
            axisLine={false}
            tickLine={false}
            tick={{ fill: CHART_COLORS.muted, fontSize: 10 }}
            tickFormatter={(value: number) => `${value}°`}
          />
          <YAxis
            yAxisId="prob"
            orientation="right"
            domain={[0, 100]}
            ticks={[0, 50, 100]}
            width={40}
            axisLine={false}
            tickLine={false}
            tick={{ fill: CHART_COLORS.muted, fontSize: 10 }}
            tickFormatter={(value: number) => `${value}%`}
          />
          <Tooltip
            content={<HourlyTooltip tempMode={tempMode} showConsensus={showConsensus} />}
            cursor={{ fill: CHART_COLORS.foreground, fillOpacity: 0.04 }}
          />
          <Bar
            yAxisId="prob"
            dataKey="probability"
            name="降水概率"
            fill={CHART_COLORS.chart3}
            fillOpacity={0.24}
            radius={[3, 3, 0, 0]}
            barSize={points.length > 30 ? 5 : 10}
            isAnimationActive={false}
          />
          <Line
            yAxisId="temp"
            type="monotone"
            dataKey="primary"
            name={tempMode === 'feels' ? '体感温度' : '气温'}
            stroke={CHART_COLORS.chart1}
            strokeWidth={2.3}
            dot={false}
            activeDot={{ r: 4, fill: CHART_COLORS.chart1, stroke: CHART_COLORS.background, strokeWidth: 2 }}
            isAnimationActive={false}
          />
          {showConsensus ? (
            <Line
              yAxisId="temp"
              type="monotone"
              dataKey="consensus"
              name="独立共识"
              stroke={CHART_COLORS.chart2}
              strokeWidth={1.5}
              strokeDasharray="5 5"
              dot={false}
              connectNulls
              isAnimationActive={false}
            />
          ) : null}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}