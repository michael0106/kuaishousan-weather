import { useState } from 'react';
import { ChevronLeft, ChevronRight, Info } from 'lucide-react';
import { useWeather } from '@/context/weather-context';
import { cn } from '@/lib/utils';
import PrecipDetailChart from '@/pages/ForecastPage/sections/PrecipDetailChart';

const MILESTONES = [
  { index: 0, label: '现在' },
  { index: 6, label: '+30 分' },
  { index: 12, label: '+60 分' },
  { index: 18, label: '+90 分' },
  { index: 24, label: '+120 分' },
];

export default function PrecipDetailPanel() {
  const { nowcast, primarySource } = useWeather();
  const [minuteOffset, setMinuteOffset] = useState(0);
  if (!nowcast) return null;

  const points = nowcast.points;
  const maxMinute = Math.min(120, ((points.length - 1) * 5) || 120);
  const clampedMinute = Math.min(maxMinute, Math.max(0, minuteOffset));
  const pointIndex = Math.min(points.length - 1, Math.round(clampedMinute / 5));
  const activePoint = points[pointIndex] ?? points[0];

  const milestonePoints = MILESTONES.map((item) => ({
    ...item,
    minute: item.index * 5,
    point: points[item.index],
  }));

  return (
    <section className="rounded-[26px] border border-border bg-card p-5 sm:p-6 lg:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <p className="font-display text-[11px] font-semibold tracking-[0.22em] text-primary">
            HIGH-RES NOWCAST · 120 MIN
          </p>
          <h2 className="mt-1.5 text-xl font-semibold leading-snug sm:text-2xl">{nowcast.headline}</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{nowcast.detail}</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="h-[2px] w-5 rounded-full bg-chart-1" />
            降水强度 mm/h
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-5 border-t-2 border-dashed border-chart-2" />
            降水概率 %
          </span>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-2.5 sm:gap-3">
        <div className="rounded-2xl bg-secondary/55 px-3 py-3.5 sm:px-4">
          <p className="text-[11px] text-muted-foreground">两小时累计</p>
          <p className="mt-1.5 font-display text-[28px] font-semibold leading-none sm:text-[34px]">
            {nowcast.totalMm.toFixed(1)}
            <span className="ml-1 text-xs font-medium text-muted-foreground">mm</span>
          </p>
        </div>
        <div className="rounded-2xl bg-secondary/55 px-3 py-3.5 sm:px-4">
          <p className="text-[11px] text-muted-foreground">峰值强度</p>
          <p className="mt-1.5 font-display text-[28px] font-semibold leading-none sm:text-[34px]">
            {nowcast.peakIntensity.toFixed(1)}
            <span className="ml-1 text-xs font-medium text-muted-foreground">mm/h</span>
          </p>
        </div>
        <div className="rounded-2xl bg-secondary/55 px-3 py-3.5 sm:px-4">
          <p className="text-[11px] text-muted-foreground">最高概率</p>
          <p className="mt-1.5 font-display text-[28px] font-semibold leading-none sm:text-[34px]">
            {nowcast.maxProbability}
            <span className="ml-0.5 text-xs font-medium text-muted-foreground">%</span>
          </p>
        </div>
      </div>

      {activePoint ? (
        <div className="mt-5 rounded-[22px] border border-border/70 bg-background/35 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] text-muted-foreground">正在查看时刻 · 按 5 分钟步进</p>
              <p className="mt-1 flex items-baseline gap-2.5">
                <span className="font-display text-2xl font-semibold tracking-wide text-foreground">
                  {activePoint.label}
                </span>
                <span className="rounded-full bg-primary/12 px-2 py-0.5 text-xs font-medium text-primary">
                  {clampedMinute === 0 ? '现在' : `未来 +${clampedMinute} 分钟`}
                </span>
              </p>
            </div>
            <div className="flex items-center gap-4 text-right">
              <div>
                <p className="text-[10px] text-muted-foreground">降水强度</p>
                <p className="font-display text-xl font-semibold text-primary">{activePoint.precipitation.toFixed(2)} mm/h</p>
              </div>
              <div>
                <p className="text-[10px] text-muted-foreground">概率 / 气温</p>
                <p className="font-display text-xl font-semibold text-foreground">
                  {activePoint.probability}%{' '}
                  <span className="text-sm font-normal text-muted-foreground">· {activePoint.temperature.toFixed(1)}°</span>
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMinuteOffset(Math.max(0, clampedMinute - 5))}
              disabled={clampedMinute <= 0}
              aria-label="后退 5 分钟"
              className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full border border-border bg-secondary/50 px-3 text-xs font-medium transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="size-4" />
              5 分钟
            </button>
            <input
              type="range"
              min={0}
              max={maxMinute}
              step={5}
              value={clampedMinute}
              onChange={(event) => setMinuteOffset(Number(event.target.value))}
              aria-label="按 5 分钟调整查看时刻"
              aria-valuetext={`${activePoint.label}，${clampedMinute === 0 ? '现在' : `未来 ${clampedMinute} 分钟`}`}
              className="min-h-11 w-full accent-primary"
            />
            <button
              type="button"
              onClick={() => setMinuteOffset(Math.min(maxMinute, clampedMinute + 5))}
              disabled={clampedMinute >= maxMinute}
              aria-label="前进 5 分钟"
              className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full border border-border bg-secondary/50 px-3 text-xs font-medium transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-40"
            >
              5 分钟
              <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      ) : null}

      <div className="mt-5 rounded-[22px] border border-border/70 bg-background/35 p-3 sm:p-5">
        <PrecipDetailChart points={points} activeMinutesFromNow={activePoint ? clampedMinute : null} />

        <div className="mt-5 border-t border-border/60 pt-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-foreground/85">关键节点（点击跳转）</span>
            <span className="text-[11px] text-muted-foreground">未来 120 分钟 · 每 5 分钟一个点</span>
          </div>
          <div className="mt-3 grid grid-cols-5 gap-1.5 rounded-2xl bg-secondary/45 p-1.5 sm:gap-2">
            {milestonePoints.map(({ index, minute, label, point }) =>
              point ? (
                <button
                  key={index}
                  type="button"
                  onClick={() => setMinuteOffset(minute)}
                  aria-pressed={clampedMinute === minute}
                  className={cn(
                    'min-w-0 rounded-xl px-1.5 py-2.5 text-center transition-colors sm:px-3 sm:text-left',
                    clampedMinute === minute
                      ? 'bg-primary/14 text-foreground ring-1 ring-primary/45'
                      : 'hover:bg-secondary/80',
                  )}
                >
                  <p className={cn('text-[10px] sm:text-[11px]', clampedMinute === minute ? 'font-medium text-primary' : 'text-muted-foreground')}>
                    {label}
                  </p>
                  <p className="mt-0.5 font-display text-sm font-medium tracking-wide text-foreground/85">
                    {point.label}
                  </p>
                  <p className="mt-1.5 font-display text-lg font-semibold leading-none sm:text-[22px]">
                    {point.precipitation.toFixed(1)}
                    <span className="ml-0.5 text-[10px] font-medium text-muted-foreground">mm/h</span>
                  </p>
                  <p className="mt-1 text-[10px] text-muted-foreground">概率 {point.probability}%</p>
                </button>
              ) : null,
            )}
          </div>
        </div>
      </div>

      <p className="mt-4 flex items-start gap-2 text-[11px] leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.8} />
        <span>
          降水强度表示该时刻的小时降水率（mm/h）。曲线把 15 分钟降水模型数据线性插值到 5 分钟显示；
          {primarySource === 'qweather'
            ? '当前已接入和风天气实况 / 官方预警，分钟级降水曲线使用 Open-Meteo 兼容基线。'
            : '当前未配置和风天气 Key，使用 Open-Meteo 兼容模式。'}
          高精度短临预报受局地对流影响，请结合官方气象预警使用。
        </span>
      </p>
    </section>
  );
}
