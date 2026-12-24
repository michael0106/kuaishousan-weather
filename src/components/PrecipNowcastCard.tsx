import { Link } from 'react-router-dom';
import { ChevronRight, CloudRain, Droplets, Gauge } from 'lucide-react';
import PrecipRibbon from '@/components/PrecipRibbon';
import { useWeather } from '@/context/weather-context';
import { formatLocalClock } from '@/lib/cycle';

export default function PrecipNowcastCard() {
  const { nowcast, snapshot, cycle } = useWeather();
  if (!nowcast) return null;

  return (
    <section className="sky-card flex h-full min-w-0 flex-col p-5 sm:p-6" aria-label="未来两小时降水">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-1.5 text-[12px] font-semibold text-muted-foreground">
          <CloudRain className="size-3.5" strokeWidth={2} />
          未来两小时降水
        </h2>
        <Link
          to="/forecast?range=120"
          className="flex items-center gap-0.5 rounded-lg py-1 text-[12px] font-medium text-accent-text transition-opacity hover:opacity-80"
        >
          分时详情
          <ChevronRight className="size-3.5" strokeWidth={2} />
        </Link>
      </div>

      <div className="mt-3">
        <p className="text-[22px] font-semibold leading-snug tracking-[-0.02em] text-foreground sm:text-[24px]">
          {nowcast.headline}
        </p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-muted-foreground">{nowcast.detail}</p>
      </div>

      <div className="mt-5 flex-1">
        <PrecipRibbon points={nowcast.points} isSnow={nowcast.isSnow} />
      </div>

      <div className="inset-tile mt-5 grid grid-cols-3 divide-x divide-[var(--separator)] py-3.5">
        <div className="min-w-0 px-3">
          <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <Droplets className="size-3" strokeWidth={2} />
            累计降水
          </p>
          <p className="mt-1 text-[22px] font-semibold leading-none text-foreground tabular-nums">
            {nowcast.totalMm.toFixed(1)}
            <span className="ml-1 text-[11px] font-normal text-muted-foreground">mm</span>
          </p>
        </div>
        <div className="min-w-0 px-3">
          <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <Gauge className="size-3" strokeWidth={2} />
            峰值强度
          </p>
          <p className="mt-1 text-[22px] font-semibold leading-none text-foreground tabular-nums">
            {nowcast.peakIntensity.toFixed(1)}
            <span className="ml-1 text-[11px] font-normal text-muted-foreground">mm/h</span>
          </p>
        </div>
        <div className="min-w-0 px-3">
          <p className="text-[11px] text-muted-foreground">最高概率</p>
          <p className="mt-1 text-[22px] font-semibold leading-none text-foreground tabular-nums">
            {nowcast.maxProbability}
            <span className="text-[12px] font-normal text-muted-foreground">%</span>
          </p>
        </div>
      </div>

      <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
        快照 {formatLocalClock(snapshot?.generatedAt ?? cycle.cycleStart)} · 每 15 分钟更新，15 分钟降水基线按 5 分钟插值显示
      </p>
    </section>
  );
}
