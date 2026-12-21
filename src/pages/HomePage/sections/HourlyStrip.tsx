import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Droplets } from 'lucide-react';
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
import { CHART_COLORS } from '@/lib/chart-colors';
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
    <div className="rounded-xl border border-border bg-popover/95 px-3 py-2.5 text-xs shadow-lg backdrop-blur">
      <p className="font-medium text-foreground">
        {point.dayLabel} {point.hourLabel}
      </p>
      <p className="mt-1.5 text-muted-foreground">
        {tempMode === 'feels' ? '体感' : '气温'}{' '}
        <span className="font-display text-base font-semibold text-foreground">
          {roundTemperature(point.displayTemp)}°
        </span>
      </p>
      <p className="mt-0.5 text-muted-foreground">
        独立共识{' '}
        <span className="font-display text-sm text-foreground">
          {point.displayConsensus === null ? '—' : `${roundTemperature(point.displayConsensus)}°`}
        </span>
      </p>
      <p className="mt-0.5 text-muted-foreground">
        降水概率 <span className="font-display text-sm text-chart-3">{point.probability}%</span>
      </p>
    </div>
  );
}

export default function HourlyStrip() {
  const { hourly, tempMode, consensus } = useWeather();
  const [range, setRange] = useState<24 | 48>(24);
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
    <section className="flex h-full min-w-0 flex-col rounded-[24px] border border-border bg-card p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-display text-[11px] font-semibold tracking-[0.22em] text-muted-foreground">HOURLY</p>
          <h2 className="mt-1 text-lg font-semibold sm:text-xl">逐时趋势</h2>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2">
          <div className="inline-flex rounded-full border border-border/80 bg-background/40 p-0.5" role="group" aria-label="逐时范围">
            {[24, 48].map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={range === value}
                onClick={() => setRange(value as 24 | 48)}
                className={cn(
                  'rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors',
                  range === value ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {value}h
              </button>
            ))}
          </div>
          <Link
            to="/forecast?range=7d"
            className="flex items-center gap-0.5 rounded-full px-1 py-0.5 text-xs font-medium text-primary transition-colors hover:text-foreground"
          >
            7 天与模型比对
            <ChevronRight className="size-3.5" />
          </Link>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs">
        <span className="text-muted-foreground">
          {periodLabel}
          <span className="mx-1.5 text-muted-foreground/50">·</span>
          最高 <span className="font-display text-base font-semibold text-foreground">{roundTemperature(maxValue)}°</span>
          <span className="mx-1 text-muted-foreground/50">/</span>
          最低 <span className="font-display text-base font-semibold text-foreground">{roundTemperature(minValue)}°</span>
        </span>
        <span className="flex items-center gap-3 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4 rounded-full" style={{ backgroundColor: CHART_COLORS.chart1 }} />
            主预报
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-0 w-4 border-t border-dashed" style={{ borderColor: CHART_COLORS.chart2 }} />
            独立共识
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: CHART_COLORS.chart3 }} />
            降水概率
          </span>
        </span>
      </div>

      <div className="mt-2 h-[166px] w-full min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData} margin={{ top: 12, right: 2, bottom: 0, left: -10 }}>
            <defs>
              <linearGradient id="hourlyTempFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={CHART_COLORS.chart1} stopOpacity={0.26} />
                <stop offset="100%" stopColor={CHART_COLORS.chart1} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke={CHART_COLORS.grid} />
            <XAxis
              dataKey="hourLabel"
              interval={range === 24 ? 3 : 7}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 10, fill: CHART_COLORS.muted }}
              tickMargin={8}
            />
            <YAxis yAxisId="temp" hide domain={['dataMin - 3', 'dataMax + 3']} />
            <YAxis yAxisId="prob" orientation="right" hide domain={[0, 100]} />
            <Tooltip
              content={<HourlyTooltip tempMode={tempMode} />}
              cursor={{ stroke: CHART_COLORS.border, strokeWidth: 1 }}
            />
            <Bar
              yAxisId="prob"
              dataKey="probability"
              fill={CHART_COLORS.chart3}
              fillOpacity={0.2}
              barSize={range === 24 ? 9 : 5}
              radius={[2, 2, 0, 0]}
              isAnimationActive={false}
            />
            <Area
              yAxisId="temp"
              type="monotone"
              dataKey="displayTemp"
              stroke={CHART_COLORS.chart1}
              strokeWidth={2}
              fill="url(#hourlyTempFill)"
              dot={false}
              activeDot={{ r: 3.5, fill: CHART_COLORS.chart1, stroke: CHART_COLORS.card, strokeWidth: 2 }}
              isAnimationActive={false}
            />
            <Line
              yAxisId="temp"
              type="monotone"
              dataKey="displayConsensus"
              stroke={CHART_COLORS.chart2}
              strokeWidth={1.4}
              strokeDasharray="4 4"
              dot={false}
              connectNulls
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="relative mt-3 min-w-0">
        <div className="rail-fade-left" aria-hidden="true" />
        <div className="rail-fade-right" aria-hidden="true" />
        <div className="scroll-rail flex gap-2 pb-2">
          {data.map((point, index) => {
            const value = tempMode === 'feels' ? point.apparentTemperature : point.temperature;
            return (
              <div
                key={point.time}
                title={`${point.dayLabel} ${point.hourLabel}`}
                className={cn(
                  'flex w-[64px] shrink-0 flex-col items-center gap-2 rounded-2xl border px-2 py-3',
                  index === 0
                    ? 'border-primary/35 bg-primary/10 text-foreground'
                    : 'border-transparent bg-secondary/45 text-foreground/90',
                )}
              >
                <span className={cn('text-[11px] font-medium', index === 0 ? 'text-primary' : 'text-muted-foreground')}>
                  {index === 0 ? '现在' : point.hourLabel}
                </span>
                <WeatherIcon
                  code={point.weatherCode}
                  isDay={point.isDay}
                  className={cn('size-5', index === 0 ? 'text-primary' : 'text-foreground/85')}
                  strokeWidth={1.7}
                />
                <span className="font-display text-[24px] font-semibold leading-none">{roundTemperature(value)}°</span>
                <span
                  className={cn(
                    'flex items-center gap-0.5 text-[11px] leading-none',
                    point.probability > 0 ? 'text-chart-3' : 'text-muted-foreground/60',
                  )}
                >
                  <Droplets className="size-3" strokeWidth={1.9} />
                  {point.probability}%
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
        {tempMode === 'feels' ? '体感温度' : '气温'} · 实线主预报，虚线为 ECMWF / GFS / ICON 等权共识 · 左右滑动查看逐时
      </p>
    </section>
  );
}