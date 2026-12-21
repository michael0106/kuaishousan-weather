import { Info } from 'lucide-react';
import { useWeather } from '@/context/weather-context';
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
  if (!nowcast) return null;

  const milestonePoints = MILESTONES.map((item) => ({
    ...item,
    point: nowcast.points[item.index],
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

      <div className="mt-5 rounded-[22px] border border-border/70 bg-background/35 p-3 sm:p-5">
        <PrecipDetailChart points={nowcast.points} />

        <div className="mt-5 border-t border-border/60 pt-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-foreground/85">关键节点</span>
            <span className="text-[11px] text-muted-foreground">未来 120 分钟 · 每 5 分钟一个点</span>
          </div>
          <div className="mt-3 grid grid-cols-5 divide-x divide-border rounded-2xl bg-secondary/45 py-3">
            {milestonePoints.map(({ index, label, point }) =>
              point ? (
                <div key={index} className="min-w-0 px-1.5 text-center sm:px-3 sm:text-left">
                  <p className="text-[10px] text-muted-foreground sm:text-[11px]">{label}</p>
                  <p className="mt-0.5 font-display text-sm font-medium tracking-wide text-foreground/80">
                    {point.label}
                  </p>
                  <p className="mt-1.5 font-display text-lg font-semibold leading-none sm:text-[22px]">
                    {point.precipitation.toFixed(1)}
                    <span className="ml-0.5 text-[10px] font-medium text-muted-foreground">mm/h</span>
                  </p>
                  <p className="mt-1 text-[10px] text-muted-foreground">概率 {point.probability}%</p>
                </div>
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