import { useState } from 'react';
import { getPrecipitationLevel } from '@/lib/weather';
import { cn } from '@/lib/utils';
import type { IMinutePoint } from '@/types/weather';

interface PrecipRibbonProps {
  points: IMinutePoint[];
  isSnow: boolean;
}

const BAR_CLASSES = [
  'bg-foreground/12',
  'bg-chart-3/80',
  'bg-accent-fill',
  'bg-chart-2',
  'bg-chart-4',
] as const;

const TICKS = ['现在', '30 分', '60 分', '90 分', '2 小时'];

export default function PrecipRibbon({ points, isSnow }: PrecipRibbonProps) {
  const [activeEpoch, setActiveEpoch] = useState<number | null>(null);
  const maxValue = Math.max(0.2, ...points.map((point) => point.precipitation));
  const isDry = points.every((point) => point.precipitation < 0.01);
  const matchedIndex = activeEpoch === null ? -1 : points.findIndex((point) => point.epoch === activeEpoch);
  const safeIndex = matchedIndex >= 0 ? matchedIndex : 0;
  const activePoint: IMinutePoint | undefined = points[safeIndex];

  return (
    <div>
      <div className="mb-2.5 flex min-h-[20px] flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px]">
        <span className="font-medium text-foreground">
          {activePoint ? (
            <>
              <span className="text-accent-text">{activePoint.label}</span>
              <span className="mx-1.5 text-muted-foreground">·</span>
              {activePoint.precipitation.toFixed(2)} mm/h
              <span className="mx-1.5 text-muted-foreground">·</span>
              概率 {activePoint.probability}%
            </>
          ) : (
            '未来 120 分钟'
          )}
        </span>
        <span className="text-muted-foreground">点按或悬停柱条查看</span>
      </div>

      <div className="relative h-24 sm:h-28" role="group" aria-label="未来两小时降水强度柱状带">
        <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-foreground/8" />
        <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-foreground/8" />
        {isDry ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center pb-2">
            <span className="rounded-full bg-[var(--fill-1)] px-3.5 py-1 text-[12px] font-medium text-muted-foreground">
              未来两小时无明显降水
            </span>
          </div>
        ) : null}
        <div className="relative flex h-full items-end gap-[3px]">
          {points.map((point, index) => {
            const level = getPrecipitationLevel(point.precipitation);
            const height = Math.max(4, Math.round((point.precipitation / maxValue) * 100));
            const barClass = isSnow && level > 0 ? 'bg-chart-3' : BAR_CLASSES[level];
            const isActive = index === safeIndex;
            return (
              <button
                key={point.epoch}
                type="button"
                title={`${point.label} · ${point.precipitation.toFixed(2)} mm/h · 概率 ${point.probability}%`}
                aria-label={`${point.label}，降水 ${point.precipitation.toFixed(2)} 毫米每小时，概率 ${point.probability}%`}
                aria-pressed={isActive}
                onMouseEnter={() => setActiveEpoch(point.epoch)}
                onFocus={() => setActiveEpoch(point.epoch)}
                onClick={() => setActiveEpoch(point.epoch)}
                className={cn(
                  'min-h-[4px] min-w-[3px] flex-1 self-end rounded-t-[3px] border-0 p-0 transition-[height,background-color,opacity] duration-500',
                  barClass,
                  isActive
                    ? 'opacity-100 ring-1 ring-foreground/75 ring-offset-2 ring-offset-card'
                    : 'opacity-78 hover:opacity-100',
                )}
                style={{ height: `${height}%` }}
              />
            );
          })}
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between text-[11px] font-medium tracking-[0.08em] text-muted-foreground">
        {TICKS.map((tick) => (
          <span key={tick}>{tick}</span>
        ))}
      </div>
    </div>
  );
}