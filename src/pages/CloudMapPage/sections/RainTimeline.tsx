import { SkipBack, SkipForward, StepBack, StepForward, Pause, Play } from 'lucide-react';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import { formatLocalClock } from '@/lib/cycle';
import { cn } from '@/lib/utils';
import type { IRainFrame } from '@/types/radar';
import type { CSSProperties } from 'react';

interface RainTimelineProps {
  frames: IRainFrame[];
  frameIndex: number;
  playing: boolean;
  onSelectFrame: (index: number) => void;
  onTogglePlay: () => void;
  onStep: (delta: number) => void;
}

const JUMP_OFFSETS = [
  { label: '−2 小时', minutes: -120 },
  { label: '−1 小时', minutes: -60 },
  { label: '现在', minutes: 0 },
  { label: '+30 分', minutes: 30 },
  { label: '+60 分', minutes: 60 },
] as const;

function frameTime(frame: IRainFrame): number {
  return frame.displayTime || frame.targetTime;
}

export default function RainTimeline({
  frames,
  frameIndex,
  playing,
  onSelectFrame,
  onTogglePlay,
  onStep,
}: RainTimelineProps) {
  const reducedMotion = usePrefersReducedMotion();
  if (frames.length === 0) return null;

  const safeIndex = Math.max(0, Math.min(frames.length - 1, frameIndex));
  const current = frames[safeIndex];
  // Use the latest observed radar frame as the pure "now" anchor on the radar timeline.
  const lastObserved = frames.reduce<IRainFrame | null>(
    (latest, item) => (item.kind === 'observed' ? item : latest),
    null,
  );
  const baseNowMs = lastObserved ? frameTime(lastObserved) : frameTime(frames[frames.length - 1]);
  const isFuture = current.kind === 'extrapolated';
  const nowIndex = frames.reduce((bestIdx, item, idx) => {
    if (item.kind !== 'observed') return bestIdx;
    const bestDiff = Math.abs(frameTime(frames[bestIdx] ?? item) - baseNowMs);
    const diff = Math.abs(frameTime(item) - baseNowMs);
    return diff <= bestDiff ? idx : bestIdx;
  }, 0);
  const nowStop = (nowIndex / Math.max(1, frames.length - 1)) * 100;
  const progressPct = (safeIndex / Math.max(1, frames.length - 1)) * 100;

  const jumpOffset = (minutes: number) => {
    const targetMs = baseNowMs + minutes * 60_000;
    let bestIdx = 0;
    let bestDiff = Number.POSITIVE_INFINITY;
    frames.forEach((item, idx) => {
      const diff = Math.abs(frameTime(item) - targetMs);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIdx = idx;
      }
    });
    onSelectFrame(bestIdx);
  };

  return (
    <section className="sky-card mt-1 min-w-0 p-4 sm:p-5" aria-label="降水云团时间轴">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3.5">
          <button
            type="button"
            onClick={onTogglePlay}
            disabled={reducedMotion}
            title={reducedMotion ? '已开启减少动态效果，自动播放停用' : playing ? '暂停回放' : '播放雷达回放与外推'}
            aria-label={playing ? '暂停时间轴回放' : '播放时间轴回放'}
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[var(--accent-fill)] text-white shadow-sm transition-all hover:bg-[var(--accent-fill-hover)] active:scale-95 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {playing ? (
              <Pause className="size-5" fill="currentColor" />
            ) : (
              <Play className="ml-0.5 size-5" fill="currentColor" />
            )}
          </button>

          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
              <p className="text-[26px] font-semibold leading-none tracking-[-0.02em] text-foreground tabular-nums">
                {formatLocalClock(frameTime(current))}
              </p>
              <span
                className={cn(
                  'inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold',
                  isFuture
                    ? 'bg-warning/12 text-warning'
                    : 'bg-[color-mix(in_srgb,var(--accent-fill)_12%,var(--card))] text-accent-text',
                )}
              >
                {isFuture ? '外推估计 · 非实况' : '雷达实况'}
              </span>
            </div>
            <p className="mt-1.5 text-[12px] text-muted-foreground tabular-nums">
              帧 {safeIndex + 1} / {frames.length} · 过去 {frames.filter((f) => f.kind === 'observed').length} 帧 / 未来外推{' '}
              {frames.filter((f) => f.kind === 'extrapolated').length} 帧
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSelectFrame(nowIndex)}
            className="inline-flex min-h-11 items-center gap-1 rounded-full bg-[var(--fill-2)] px-3 text-[13px] font-medium text-foreground transition-colors hover:bg-[var(--fill)]"
            aria-label="回到当前时刻"
          >
            <SkipBack className="size-3.5" strokeWidth={2} />
            现在
          </button>
          <button
            type="button"
            onClick={() => onStep(-1)}
            aria-label="上一帧"
            className="flex size-11 items-center justify-center rounded-full bg-[var(--fill-2)] text-foreground transition-colors hover:bg-[var(--fill)] active:scale-95"
          >
            <StepBack className="size-4" strokeWidth={2} />
          </button>
          <button
            type="button"
            onClick={() => onStep(1)}
            aria-label="下一帧"
            className="flex size-11 items-center justify-center rounded-full bg-[var(--fill-2)] text-foreground transition-colors hover:bg-[var(--fill)] active:scale-95"
          >
            <StepForward className="size-4" strokeWidth={2} />
          </button>
          <button
            type="button"
            onClick={() => jumpOffset(60)}
            title="跳到约一小时后外推"
            aria-label="跳到一小时后外推"
            className="hidden min-h-11 items-center gap-1 rounded-full bg-[var(--fill-2)] px-3 text-[13px] font-medium text-foreground transition-colors hover:bg-[var(--fill)] sm:inline-flex"
          >
            +1h
            <SkipForward className="size-3.5" strokeWidth={2} />
          </button>
        </div>
      </div>

      <div className="relative mt-3">
        <div className="pointer-events-none absolute inset-x-3 top-1/2 h-4 -translate-y-1/2" aria-hidden="true">
          <span
            className="absolute top-1/2 h-3 w-[2px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--orange)]"
            style={{ left: `${nowStop}%` }}
            title="现在位置"
          />
        </div>
        <input
          type="range"
          min={0}
          max={Math.max(0, frames.length - 1)}
          step={1}
          value={safeIndex}
          onChange={(event) => onSelectFrame(Number(event.target.value))}
          aria-label="降水云团时间轴"
          aria-valuetext={`${formatLocalClock(frameTime(current))}，${isFuture ? '外推估计' : '雷达实况'}，第 ${safeIndex + 1} 帧共 ${frames.length} 帧`}
          className="rain-timeline-range relative z-10 block w-full"
          style={{ '--now-stop': `${nowStop}%`, '--range-pct': `${progressPct}%` } as CSSProperties}
        />
      </div>

      <div className="no-scrollbar mt-1 flex items-center justify-between gap-1.5 overflow-x-auto pb-0.5">
        <div className="flex gap-1.5">
          {JUMP_OFFSETS.map((tick) => {
            const targetMs = baseNowMs + tick.minutes * 60_000;
            const active = Math.abs(frameTime(current) - targetMs) < 11 * 60_000;
            return (
              <button
                key={tick.label}
                type="button"
                onClick={() => jumpOffset(tick.minutes)}
                className={cn(
                  'min-h-9 shrink-0 rounded-full px-3 text-[12px] font-medium transition-colors tabular-nums',
                  active
                    ? 'bg-[color-mix(in_srgb,var(--accent-fill)_12%,var(--card))] text-accent-text'
                    : 'text-muted-foreground hover:bg-[var(--fill-1)] hover:text-foreground',
                )}
              >
                {tick.label}
              </button>
            );
          })}
        </div>
        <span className="hidden shrink-0 text-[11px] text-muted-foreground md:inline">步进 15 分钟</span>
      </div>
    </section>
  );
}
