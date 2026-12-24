import { useMemo, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, CloudRain, Crosshair, Droplets, Gauge, Radar } from 'lucide-react';
import PrecipDetailChart from '@/pages/ForecastPage/sections/PrecipDetailChart';
import { Button } from '@/components/ui/button';
import { useWeather } from '@/context/weather-context';
import { formatLocalClock } from '@/lib/cycle';
import { getPrecipitationLevel } from '@/lib/weather';

const RAIN_LEVEL_NAMES = ['无降水', '小雨', '中雨', '大雨', '暴雨'] as const;
import { cn } from '@/lib/utils';

const MILESTONES = [
  { minute: 0, label: '现在' },
  { minute: 20, label: '+20 分' },
  { minute: 40, label: '+40 分' },
  { minute: 60, label: '+60 分' },
  { minute: 90, label: '+90 分' },
  { minute: 120, label: '+120 分' },
] as const;

export default function PrecipDetailPanel() {
  const { nowcast, cycle, snapshot } = useWeather();
  const [activeMinutesFromNow, setActiveMinutesFromNow] = useState(0);
  const baseEpoch = nowcast?.points[0]?.epoch ?? 0;
  const maxMinute = 120;
  const clampedMinute = Math.max(0, Math.min(maxMinute, activeMinutesFromNow));
  const viewEpochMs = baseEpoch + clampedMinute * 60_000;

  const point = useMemo(() => {
    if (!nowcast || nowcast.points.length === 0) return null;
    return nowcast.points.reduce((best, item) => {
      const bestDiff = Math.abs(item.epoch - viewEpochMs);
      const itemDiff = Math.abs(item.epoch - viewEpochMs);
      return bestDiff <= itemDiff ? best : item;
    }, nowcast.points[0]);
  }, [nowcast, viewEpochMs]);

  if (!nowcast || !point) return null;

  const level = getPrecipitationLevel(point.precipitation);
  const levelLabel = nowcast.isSnow && level > 0 ? '降雪' : RAIN_LEVEL_NAMES[level];
  const unit = 'mm/h';
  const progressPct = (clampedMinute / maxMinute) * 100;

  const selectMinute = (minute: number) => {
    const next = Math.max(0, Math.min(maxMinute, Math.round(minute / 5) * 5));
    setActiveMinutesFromNow(next);
  };

  return (
    <section className="sky-card min-w-0 p-5 sm:p-6 lg:p-7" aria-label="120 分钟精细降水预报">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[12px] font-semibold text-muted-foreground">
            <CloudRain className="size-3.5" strokeWidth={2} />
            5 分钟精细降水插值
          </div>
          <h2 className="mt-2 text-[22px] font-semibold leading-snug tracking-[-0.02em] text-foreground sm:text-[26px]">
            {nowcast.headline}
          </h2>
          <p className="mt-1.5 max-w-2xl text-[14px] leading-relaxed text-muted-foreground">
            {nowcast.detail}
          </p>
        </div>

        <Link
          to="/cloudmap"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[color-mix(in_srgb,var(--accent-fill)_12%,var(--card))] px-4 text-[14px] font-medium text-accent-text transition-all hover:bg-[color-mix(in_srgb,var(--accent-fill)_20%,var(--card))] active:scale-[0.97]"
        >
          <Radar className="size-4" strokeWidth={2} />
          打开降水云图
        </Link>
      </div>

      {/* Moment readout card */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-[18px] bg-[var(--fill-1)] px-4 py-4 sm:px-5">
        <div className="flex items-center gap-3.5">
          <span className="flex size-11 items-center justify-center rounded-full bg-[var(--accent-fill)] text-white shadow-sm">
            <Crosshair className="size-5" strokeWidth={2} />
          </span>
          <div>
            <p className="text-[12px] font-medium text-muted-foreground">正在查看时刻</p>
            <p className="text-[28px] font-semibold leading-tight tracking-[-0.02em] text-foreground tabular-nums sm:text-[32px]">
              {formatLocalClock(viewEpochMs)}
              <span className="ml-2.5 align-middle text-[14px] font-medium text-accent-text">
                {clampedMinute === 0 ? '当前时刻' : `未来 +${clampedMinute} 分钟`}
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-[13px]">
          <div>
            <p className="text-[12px] text-muted-foreground">{nowcast.isSnow ? '降雪' : '降雨'}强度</p>
            <p className="mt-0.5 text-[20px] font-semibold text-foreground tabular-nums">
              {point.precipitation.toFixed(2)}
              <span className="ml-1 text-[12px] font-normal text-muted-foreground">{unit}</span>
            </p>
          </div>
          <div className="border-l border-[var(--separator)] pl-5">
            <p className="text-[12px] text-muted-foreground">雨势等级</p>
            <p className="mt-0.5 text-[16px] font-semibold text-accent-text">{levelLabel}</p>
          </div>
          <div className="border-l border-[var(--separator)] pl-5">
            <p className="text-[12px] text-muted-foreground">降水概率</p>
            <p className="mt-0.5 text-[20px] font-semibold text-foreground tabular-nums">
              {Math.round(point.probability)}%
            </p>
          </div>
        </div>
      </div>

      {/* Apple-like timeline scrubber with 5-minute keyboard stepping */}
      <div className="mt-6">
        <div className="flex items-center justify-between text-[12px] font-medium text-muted-foreground">
          <span>拖动时间轴逐帧查看（5 分钟步进）</span>
          <span className="tabular-nums">{clampedMinute} / 120 分钟</span>
        </div>

        <div className="mt-2 flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            aria-label="后退 5 分钟"
            disabled={clampedMinute === 0}
            onClick={() => selectMinute(clampedMinute - 5)}
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[var(--fill-2)] text-foreground transition-all hover:bg-[var(--fill)] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="size-5" strokeWidth={2} />
          </button>

          <div className="relative min-w-0 flex-1">
            <input
              type="range"
              min={0}
              max={maxMinute}
              step={5}
              value={clampedMinute}
              aria-label="按 5 分钟调整查看时刻"
              aria-valuetext={`未来 ${clampedMinute} 分钟，${formatLocalClock(viewEpochMs)}，强度 ${point.precipitation.toFixed(2)} ${unit}`}
              onChange={(event) => selectMinute(Number(event.target.value))}
              style={{ '--range-pct': `${progressPct}%` } as CSSProperties}
              className="rain-timeline-range block w-full"
            />
            <div aria-hidden="true" className="pointer-events-none mt-0.5 flex justify-between text-[10px] text-muted-foreground tabular-nums">
              <span>0</span>
              <span>30</span>
              <span>60</span>
              <span>90</span>
              <span>120 分</span>
            </div>
          </div>

          <button
            type="button"
            aria-label="前进 5 分钟"
            disabled={clampedMinute === maxMinute}
            onClick={() => selectMinute(clampedMinute + 5)}
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[var(--fill-2)] text-foreground transition-all hover:bg-[var(--fill)] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronRight className="size-5" strokeWidth={2} />
          </button>
        </div>
      </div>

      {/* Milestone segmented pills */}
      <div
        role="group"
        aria-label="关键时刻"
        className="mt-5 grid grid-cols-3 gap-0.5 rounded-[13px] bg-[var(--segment-track)] p-1 sm:grid-cols-6"
      >
        {MILESTONES.map((item) => {
          const isSelected = Math.abs(clampedMinute - item.minute) <= 5 && (item.minute === 0 ? clampedMinute === 0 : clampedMinute >= item.minute);
          const isExact = clampedMinute === item.minute;
          return (
            <button
              key={item.minute}
              type="button"
              aria-pressed={isExact}
              onClick={() => selectMinute(item.minute)}
              className={cn(
                'apple-segment py-2 text-[13px]',
                isExact && 'bg-[var(--segment-selected)] text-foreground shadow-[var(--shadow-segment)]',
                !isExact && isSelected && 'text-foreground',
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Chart */}
      <div className="inset-tile mt-5 min-w-0 p-3 sm:p-4">
        <PrecipDetailChart points={nowcast.points} activeMinutesFromNow={clampedMinute} />
      </div>

      <div className="mt-5 grid grid-cols-3 gap-3">
        <div className="inset-tile p-3.5">
          <p className="flex items-center gap-1 text-[12px] text-muted-foreground">
            <Droplets className="size-3.5 text-accent-text" /> 累计水量
          </p>
          <p className="mt-1.5 text-[22px] font-semibold text-foreground tabular-nums">
            {nowcast.totalMm.toFixed(1)} <span className="text-[12px] font-normal text-muted-foreground">mm</span>
          </p>
        </div>
        <div className="inset-tile p-3.5">
          <p className="flex items-center gap-1 text-[12px] text-muted-foreground">
            <Gauge className="size-3.5 text-accent-text" /> 峰值雨强
          </p>
          <p className="mt-1.5 text-[22px] font-semibold text-foreground tabular-nums">
            {nowcast.peakIntensity.toFixed(1)} <span className="text-[12px] font-normal text-muted-foreground">mm/h</span>
          </p>
        </div>
        <div className="inset-tile p-3.5">
          <p className="text-[12px] text-muted-foreground">快照周期</p>
          <p className="mt-1.5 text-[20px] font-semibold text-foreground tabular-nums sm:text-[22px]">
            {formatLocalClock(snapshot?.generatedAt ?? cycle.cycleStart)}
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[12px] text-muted-foreground">
        <p>观测基线每 15 分钟更新一次；15 分钟预报基线按 5 分钟线性插值展示。</p>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" onClick={() => selectMinute(0)} disabled={clampedMinute === 0}>
            回到当前时刻
          </Button>
        </div>
      </div>
    </section>
  );
}
