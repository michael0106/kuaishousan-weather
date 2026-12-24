import { useMemo, useState } from 'react';
import { ArrowUp, ChevronDown, Droplets, GitCompareArrows } from 'lucide-react';
import { Button } from '@/components/ui/button';
import WeatherIcon from '@/components/WeatherIcon';
import { useWeather } from '@/context/weather-context';
import HourlyTrendChart from '@/pages/ForecastPage/sections/HourlyTrendChart';
import { CHART_COLORS } from '@/lib/chart-colors';
import { getWeatherMeta, roundTemperature, windArrowRotation } from '@/lib/weather';
import { cn } from '@/lib/utils';

interface HourlyForecastPanelProps {
  range: 24 | 48;
}

export default function HourlyForecastPanel({ range }: HourlyForecastPanelProps) {
  const { hourly, tempMode, consensus } = useWeather();
  const [showAll, setShowAll] = useState(false);
  const [showConsensus, setShowConsensus] = useState(true);
  const points = useMemo(() => hourly.slice(0, range), [hourly, range]);
  const visibleRows = showAll ? points : points.slice(0, Math.min(12, points.length));

  if (points.length === 0) return null;

  const maxPoint = points.reduce(
    (best, point) => {
      const value = tempMode === 'feels' ? point.apparentTemperature : point.temperature;
      const bestValue = tempMode === 'feels' ? best.apparentTemperature : best.temperature;
      return value > bestValue ? point : best;
    },
    points[0],
  );
  const minPoint = points.reduce(
    (best, point) => {
      const value = tempMode === 'feels' ? point.apparentTemperature : point.temperature;
      const bestValue = tempMode === 'feels' ? best.apparentTemperature : best.temperature;
      return value < bestValue ? point : best;
    },
    points[0],
  );

  const maxTemp = tempMode === 'feels' ? maxPoint.apparentTemperature : maxPoint.temperature;
  const minTemp = tempMode === 'feels' ? minPoint.apparentTemperature : minPoint.temperature;

  return (
    <section className="min-w-0 rounded-[26px] border border-border bg-card p-5 sm:p-6 lg:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-display text-[11px] font-semibold tracking-[0.22em] text-muted-foreground">
            HOURLY TREND
          </p>
          <h2 className="mt-1.5 text-xl font-semibold sm:text-2xl">未来 {range} 小时</h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {tempMode === 'feels' ? '体感温度' : '平均气温'}走势 · 叠加 ECMWF / GFS / ICON 等权共识与逐小时降水概率
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="h-[2px] w-5 rounded-full" style={{ backgroundColor: CHART_COLORS.chart1 }} />
            {tempMode === 'feels' ? '体感温度' : '气温'}
          </span>
          <button
            type="button"
            onClick={() => setShowConsensus((value) => !value)}
            aria-pressed={showConsensus}
            className={cn(
              'flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition-colors',
              showConsensus
                ? 'border-chart-2/35 bg-chart-2/8 text-foreground/85'
                : 'border-border bg-secondary/40 text-muted-foreground hover:text-foreground',
            )}
            title="切换独立模式共识虚线"
          >
            <GitCompareArrows className="size-3.5" />
            独立共识
            <span className="w-4 border-t border-dashed" style={{ borderColor: CHART_COLORS.chart2 }} />
          </button>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-[2px]" style={{ backgroundColor: CHART_COLORS.chart3 }} />
            降水概率
          </span>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-2xl bg-secondary/50 px-3.5 py-3">
          <p className="text-[11px] text-muted-foreground">{tempMode === 'feels' ? '体感最高' : '气温最高'}</p>
          <p className="tabular-nums mt-1 font-display text-[26px] font-semibold leading-none">
            {roundTemperature(maxTemp)}°
            <span className="ml-1.5 text-[11px] font-medium text-muted-foreground">{maxPoint.hourLabel}</span>
          </p>
        </div>
        <div className="rounded-2xl bg-secondary/50 px-3.5 py-3">
          <p className="text-[11px] text-muted-foreground">{tempMode === 'feels' ? '体感最低' : '气温最低'}</p>
          <p className="tabular-nums mt-1 font-display text-[26px] font-semibold leading-none">
            {roundTemperature(minTemp)}°
            <span className="ml-1.5 text-[11px] font-medium text-muted-foreground">{minPoint.hourLabel}</span>
          </p>
        </div>
        <div className="rounded-2xl bg-secondary/50 px-3.5 py-3">
          <p className="text-[11px] text-muted-foreground">模型共识时段</p>
          <p className="tabular-nums mt-1 font-display text-[26px] font-semibold leading-none">
            {consensus.filter((point) => point.sourcesUsed >= 2).length}
            <span className="ml-1 text-[11px] font-medium text-muted-foreground">/ {points.length} h</span>
          </p>
        </div>
        <div className="rounded-2xl bg-secondary/50 px-3.5 py-3">
          <p className="text-[11px] text-muted-foreground">峰值降水概率</p>
          <p className="tabular-nums mt-1 font-display text-[26px] font-semibold leading-none">
            {Math.max(...points.map((point) => point.probability))}
            <span className="ml-0.5 text-xs font-medium text-muted-foreground">%</span>
          </p>
        </div>
      </div>

      <div className="mt-5 min-w-0 rounded-[22px] border border-border/70 bg-background/35 p-3 sm:p-5">
        <HourlyTrendChart points={points} tempMode={tempMode} consensus={consensus} showConsensus={showConsensus} />
      </div>

      <div className="mt-5 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-medium text-foreground/85">逐小时明细</p>
          <p className="text-[11px] text-muted-foreground">
            {showAll ? `已显示 ${points.length} 小时` : `当前显示前 ${Math.min(12, points.length)} 小时`} · 当前口径：
            {tempMode === 'feels' ? '体感温度' : '平均气温'}
          </p>
        </div>

        <div className="mt-3 hidden grid-cols-[112px_minmax(0,1fr)_64px_72px_66px_84px] gap-2 px-2 pb-2 text-[11px] text-muted-foreground sm:grid">
          <span>时间</span>
          <span>天气</span>
          <span className={cn('text-right', tempMode === 'average' && 'font-medium text-foreground/85')}>气温</span>
          <span className={cn('text-right', tempMode === 'feels' && 'font-medium text-foreground/85')}>体感</span>
          <span className="text-right">降水概率</span>
          <span className="text-right">风速</span>
        </div>

        <div className="scroll-rail overscroll-x-contain">
          <div className="min-w-[520px] sm:min-w-0">
            {visibleRows.map((point, index) => {
              const meta = getWeatherMeta(point.weatherCode, point.isDay);
              return (
                <div
                  key={point.time}
                  className={cn(
                    'grid grid-cols-[72px_minmax(0,1fr)_44px_52px] items-center gap-2 border-b border-border/45 px-2 py-2.5 last:border-b-0 sm:grid-cols-[112px_minmax(0,1fr)_64px_72px_66px_84px]',
                    index === 0 && 'rounded-xl border-b-transparent bg-primary/8',
                  )}
                >
                  <div className="min-w-0">
                    <p className={cn('text-sm font-medium', index === 0 && 'text-primary')}>
                      {index === 0 ? '现在' : point.hourLabel}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">{point.dayLabel}</p>
                  </div>
                  <div className="flex min-w-0 items-center gap-2">
                    <WeatherIcon
                      code={point.weatherCode}
                      isDay={point.isDay}
                      className={cn('size-5', index === 0 ? 'text-primary' : 'text-foreground/80')}
                      strokeWidth={1.7}
                    />
                    <span className="truncate text-sm">{meta.label}</span>
                  </div>
                  <span
                    className={cn(
                      'text-right font-display text-lg font-semibold leading-none',
                      tempMode !== 'average' && 'text-muted-foreground',
                    )}
                  >
                    {roundTemperature(point.temperature)}°
                  </span>
                  <span
                    className={cn(
                      'hidden text-right font-display text-sm leading-none sm:block',
                      tempMode === 'feels' ? 'font-semibold text-foreground' : 'text-muted-foreground',
                    )}
                  >
                    {roundTemperature(point.apparentTemperature)}°
                  </span>
                  <div
                    className={cn(
                      'flex items-center justify-end gap-1 text-xs',
                      point.probability > 0 ? 'text-chart-3' : 'text-muted-foreground',
                    )}
                  >
                    <Droplets className="size-3.5 shrink-0" strokeWidth={1.8} />
                    <span className="font-display text-sm leading-none">{point.probability}%</span>
                  </div>
                  <div className="hidden items-center justify-end gap-1.5 text-xs text-muted-foreground sm:flex">
                    <ArrowUp
                      className="size-3.5 shrink-0"
                      strokeWidth={1.9}
                      style={{ transform: `rotate(${windArrowRotation(point.windDirection)}deg)` }}
                    />
                    <span className="font-display text-sm leading-none">{Math.round(point.windSpeed)} km/h</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {points.length > 12 ? (
          <div className="mt-4 flex justify-center">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowAll((previous) => !previous)}
              className="rounded-full border-border bg-secondary px-5 text-sm hover:bg-secondary/80"
            >
              {showAll ? '收起至 12 小时' : `展开全部 ${points.length} 小时`}
              <ChevronDown className={cn('size-4 transition-transform', showAll && 'rotate-180')} />
            </Button>
          </div>
        ) : null}
      </div>
    </section>
  );
}