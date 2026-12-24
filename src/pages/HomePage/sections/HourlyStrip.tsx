import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Clock, Droplets } from 'lucide-react';
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import WeatherIcon from '@/components/WeatherIcon';
import { useWeather } from '@/context/weather-context';
import { useChartPalette } from '@/lib/chart-colors';
import { roundTemperature } from '@/lib/weather';
import { cn } from '@/lib/utils';
import type { TemperatureMode } from '@/types/snapshot';

interface IHourlyChartPoint {
  hourLabel: string;
  dayLabel: string;
  displayTemp: number;
  displayConsensus: number | null;
  probability: number;
  temp: number;
  feels: number;
}

interface IHourlyTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: IHourlyChartPoint }>;
  tempMode: TemperatureMode;
}

function HourlyTooltip({ active, payload, tempMode }: IHourlyTooltipProps) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="rounded-[14px] border border-card-border bg-popover px-3.5 py-2.5 text-[12px] shadow-[var(--shadow-popover)]">
      <p className="font-medium text-foreground">
        {point.dayLabel} {point.hourLabel}
      </p>
      <p className="mt-1.5 text-muted-foreground">
        {tempMode === 'feels' ? '体感' : '气温'}{' '}
        <span className="ml-1 text-[14px] font-semibold text-foreground">
          {roundTemperature(point.displayTemp)}°
        </span>
      </p>
      <p className="mt-0.5 text-muted-foreground">
        独立共识{' '}
        <span className="ml-1 font-medium text-foreground">
          {point.displayConsensus === null ? '—' : `${roundTemperature(point.displayConsensus)}°`}
        </span>
      </p>
      <p className="mt-0.5 text-muted-foreground">
        降水概率 <span className="ml-1 font-medium text-chart-3">{point.probability}%</span>
      </p>
    </div>
  );
}

export default function HourlyStrip() {
  const { hourly, tempMode, consensus } = useWeather();
  const [range, setRange] = useState<24 | 48>(24);
  const palette = useChartPalette();
  const data = useMemo(() => hourly.slice(0, range), [hourly, range]);

  const consensusByEpoch = useMemo(() => {
    const map = new Map<number, { temp: number | null; feelsLike: number | null }>();
    for (const point of consensus) {
      map.set(Math.round(point.epoch / 1000), { temp: point.temp, feelsLike: point.feelsLike });
    }
    return map;
  }, [consensus]);

  const chartData: IHourlyChartPoint[] = data.map((hour) => {
    const match = consensusByEpoch.get(Math.round(hour.epoch / 1000));
    return {
      hourLabel: hour.hourLabel,
      dayLabel: hour.dayLabel,
      displayTemp: tempMode === 'feels' ? hour.apparentTemperature : hour.temperature,
      displayConsensus: tempMode === 'feels' ? match?.feelsLike ?? null : match?.temp ?? null,
      probability: hour.probability,
      temp: hour.temperature,
      feels: hour.apparentTemperature,
    };
  });

  if (data.length === 0) return null;

  const maxPoint = data.reduce((best, point) => {
    const value = tempMode === 'feels' ? point.apparentTemperature : point.temperature;
    const bestValue = tempMode === 'feels' ? best.apparentTemperature : best.temperature;
    return value > bestValue ? point : best;
  }, data[0]);
  const minPoint = data.reduce((best, point) => {
    const value = tempMode === 'feels' ? point.apparentTemperature : point.temperature;
    const bestValue = tempMode === 'feels' ? best.apparentTemperature : best.temperature;
    return value < bestValue ? point : best;
  }, data[0]);
  const maxValue = tempMode === 'feels' ? maxPoint.apparentTemperature : maxPoint.temperature;
  const minValue = tempMode === 'feels' ? minPoint.apparentTemperature : minPoint.temperature;
  const periodLabel = range === 24 ? '未来 24 小时' : '未来 48 小时';

  return (
    <section className="sky-card flex h-full min-w-0 flex-col p-5 sm:p-6" aria-label="逐小时天气预报">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-1.5 text-[12px] font-semibold text-muted-foreground">
          <Clock className="size-3.5" strokeWidth={2} />
          逐小时预报
        </h2>
        <div className="flex items-center gap-2.5">
          <div className="apple-segmented" role="group" aria-label="逐时范围">
            {[24, 48].map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={range === value}
                onClick={() => setRange(value as 24 | 48)}
                className="apple-segment px-2.5 py-1 text-[12px]"
              >
                {value} 小时
              </button>
            ))}
          </div>
          <Link
            to="/forecast?range=24"
            aria-label="查看完整分时预报"
            className="flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-[var(--fill-1)] hover:text-foreground"
          >
            <ChevronRight className="size-4" strokeWidth={2} />
          </Link>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[13px]">
        <p className="text-muted-foreground">
          {periodLabel} · 最高 <span className="font-semibold text-foreground tabular-nums">{roundTemperature(maxValue)}°</span>
          <span className="mx-1 text-muted-foreground">/</span>
          最低 <span className="font-semibold text-foreground tabular-nums">{roundTemperature(minValue)}°</span>
        </p>
        <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <span className="inline-block h-0.5 w-3.5 rounded-full" style={{ backgroundColor: palette.chart1 }} />
            主预报
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-0 w-3.5 border-t border-dashed" style={{ borderColor: palette.chart2 }} />
            共识
          </span>
        </div>
      </div>

      <div className="mt-2 h-[150px] w-full min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData} margin={{ top: 10, right: 4, bottom: 0, left: -8 }}>
            <defs>
              <linearGradient id="hourlyTempFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={palette.chart1} stopOpacity={0.18} />
                <stop offset="100%" stopColor={palette.chart1} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke={palette.grid} />
            <XAxis
              dataKey="hourLabel"
              interval={range === 24 ? 3 : 7}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 11, fill: palette.muted }}
              tickMargin={8}
            />
            <YAxis yAxisId="temp" hide domain={['dataMin - 3', 'dataMax + 3']} />
            <YAxis yAxisId="prob" orientation="right" hide domain={[0, 100]} />
            <Tooltip
              content={<HourlyTooltip tempMode={tempMode} />}
              cursor={{ stroke: palette.border, strokeWidth: 1 }}
            />
            <Bar
              yAxisId="prob"
              dataKey="probability"
              fill={palette.chart3}
              fillOpacity={0.16}
              barSize={range === 24 ? 8 : 5}
              radius={[3, 3, 0, 0]}
              isAnimationActive={false}
            />
            <Area
              yAxisId="temp"
              type="monotone"
              dataKey="displayTemp"
              stroke={palette.chart1}
              strokeWidth={2.2}
              fill="url(#hourlyTempFill)"
              dot={false}
              activeDot={{ r: 4, fill: palette.chart1, stroke: palette.card, strokeWidth: 2 }}
              isAnimationActive={false}
            />
            <Line
              yAxisId="temp"
              type="monotone"
              dataKey="displayConsensus"
              stroke={palette.chart2}
              strokeWidth={1.5}
              strokeDasharray="4 4"
              dot={false}
              connectNulls
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="rail-scroller relative mt-3 min-w-0 overflow-x-auto pb-1">
        <div className="flex gap-2 pb-1">
          {data.map((point, index) => {
            const value = tempMode === 'feels' ? point.apparentTemperature : point.temperature;
            return (
              <div
                key={point.time}
                title={`${point.dayLabel} ${point.hourLabel}`}
                className={cn(
                  'flex w-[62px] shrink-0 flex-col items-center gap-1.5 rounded-[14px] px-2 py-3 transition-colors',
                  index === 0
                    ? 'bg-[color-mix(in_srgb,var(--accent-fill)_10%,var(--card))]'
                    : 'bg-[var(--fill-1)]',
                )}
              >
                <span
                  className={cn(
                    'text-[12px] font-medium',
                    index === 0 ? 'text-accent-text' : 'text-muted-foreground',
                  )}
                >
                  {index === 0 ? '现在' : point.hourLabel}
                </span>
                <WeatherIcon code={point.weatherCode} isDay={point.isDay} colored className="size-5" strokeWidth={1.8} />
                <span className="text-[21px] font-semibold leading-none tracking-[-0.02em] text-foreground tabular-nums">
                  {roundTemperature(value)}°
                </span>
                <span
                  className={cn(
                    'flex items-center gap-0.5 text-[11px] leading-none',
                    point.probability > 0 ? 'text-chart-3' : 'text-muted-foreground',
                  )}
                >
                  <Droplets className="size-3" strokeWidth={2} />
                  {point.probability}%
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <p className="mt-auto pt-3 text-[11px] leading-relaxed text-muted-foreground">
        {tempMode === 'feels' ? '体感温度' : '气温'} · 左右滑动查看完整 {range} 小时
      </p>
    </section>
  );
}
