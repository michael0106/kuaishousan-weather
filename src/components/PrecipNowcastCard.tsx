import { Link } from 'react-router-dom';
import { ChevronRight, CloudRain, Droplets, Gauge, TimerReset } from 'lucide-react';
import PrecipRibbon from '@/components/PrecipRibbon';
import { useWeather } from '@/context/weather-context';
import { formatLocalClock } from '@/lib/cycle';

export default function PrecipNowcastCard() {
  const { nowcast, snapshot, cycle, primarySource } = useWeather();
  if (!nowcast) return null;

  const sourceNote =
    primarySource === 'qweather'
      ? '和风天气实况 / 预警 + Open-Meteo 15 分钟降水基线 · 5 分钟线性插值'
      : 'Open-Meteo 15 分钟模型 · 5 分钟线性插值 · 当前为兼容模式';

  return (
    <section className="flex h-full min-w-0 flex-col rounded-[24px] border border-border bg-card p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-display text-[11px] font-semibold tracking-[0.22em] text-primary">
            NOWCAST · 120 MIN
          </p>
          <h2 className="mt-1 text-lg font-semibold sm:text-xl">未来两小时降水</h2>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary/55 px-2.5 py-1 text-[10px] font-medium text-muted-foreground">
            <TimerReset className="size-3" />
            快照 {formatLocalClock(snapshot?.generatedAt ?? cycle.cycleStart)}
          </span>
          <Link
            to="/forecast?range=120"
            className="flex items-center gap-0.5 rounded-full px-1 py-0.5 text-xs font-medium text-primary transition-colors hover:text-foreground"
          >
            分时详情
            <ChevronRight className="size-3.5" />
          </Link>
        </div>
      </div>

      <div className="mt-5">
        <p className="flex items-start gap-2 text-xl font-semibold leading-snug sm:text-[22px]">
          <CloudRain className="mt-1 size-5 shrink-0 text-primary" strokeWidth={1.9} />
          <span>{nowcast.headline}</span>
        </p>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{nowcast.detail}</p>
      </div>

      <div className="mt-5 flex-1">
        <PrecipRibbon points={nowcast.points} isSnow={nowcast.isSnow} />
      </div>

      <div className="mt-4 grid grid-cols-3 divide-x divide-border rounded-2xl bg-secondary/55 py-3">
        <div className="min-w-0 px-3">
          <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Droplets className="size-3.5 shrink-0" />
            累计降水
          </p>
          <p className="tabular-nums mt-1 font-display text-2xl font-semibold leading-none">
            {nowcast.totalMm.toFixed(1)}
            <span className="ml-1 text-xs font-medium text-muted-foreground">mm</span>
          </p>
        </div>
        <div className="min-w-0 px-3">
          <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Gauge className="size-3.5 shrink-0" />
            峰值强度
          </p>
          <p className="tabular-nums mt-1 font-display text-2xl font-semibold leading-none">
            {nowcast.peakIntensity.toFixed(1)}
            <span className="ml-1 text-xs font-medium text-muted-foreground">mm/h</span>
          </p>
        </div>
        <div className="min-w-0 px-3">
          <p className="text-[11px] text-muted-foreground">最高概率</p>
          <p className="tabular-nums mt-1 font-display text-2xl font-semibold leading-none">
            {nowcast.maxProbability}
            <span className="ml-0.5 text-xs font-medium text-muted-foreground">%</span>
          </p>
        </div>
      </div>

      <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">{sourceNote}</p>
    </section>
  );
}