import type { CSSProperties } from 'react';
import { Pause, Play, StepBack, StepForward } from 'lucide-react';
import { formatLocalClock } from '@/lib/cycle';
import { RADAR_PAST_SLOTS } from '@/lib/radar';
import { cn } from '@/lib/utils';
import type { IRainFrame } from '@/types/radar';

interface RainTimelineProps {
  frames: IRainFrame[];
  frameIndex: number;
  playing: boolean;
  onSelectFrame: (index: number) => void;
  onTogglePlay: () => void;
  onStep: (delta: number) => void;
}

const NOW_INDEX = RADAR_PAST_SLOTS - 1;
const TICK_LABELS = [
  { index: 0, label: '−2 小时' },
  { index: 4, label: '−1 小时' },
  { index: NOW_INDEX, label: '现在' },
  { index: NOW_INDEX + 2, label: '+30 分' },
  { index: NOW_INDEX + 4, label: '+60 分' },
];

export default function RainTimeline({
  frames,
  frameIndex,
  playing,
  onSelectFrame,
  onTogglePlay,
  onStep,
}: RainTimelineProps) {
  const safeIndex = Math.min(Math.max(0, frameIndex), Math.max(0, frames.length - 1));
  const frame = frames[safeIndex];
  if (!frame) return null;

  const isFuture = frame.kind === 'extrapolated';
  const relativeLabel =
    safeIndex === NOW_INDEX
      ? '现在'
      : safeIndex < NOW_INDEX
        ? `${(NOW_INDEX - safeIndex) * 15} 分钟前`
        : `${(safeIndex - NOW_INDEX) * 15} 分钟后`;
  const nowStop = frames.length > 1 ? (NOW_INDEX / (frames.length - 1)) * 100 : 0;

  return (
    <div className="min-w-0 rounded-2xl border border-border/75 bg-card/88 p-3 shadow-lg backdrop-blur-xl sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={() => onStep(-1)}
            aria-label="上一帧"
            className="flex size-8 items-center justify-center rounded-full border border-border/80 bg-background/45 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <StepBack className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={playing ? '暂停时间轴播放' : '播放时间轴'}
            className="flex size-10 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform hover:scale-[1.03]"
          >
            {playing ? <Pause className="size-4" fill="currentColor" /> : <Play className="ml-0.5 size-4" fill="currentColor" />}
          </button>
          <button
            type="button"
            onClick={() => onStep(1)}
            aria-label="下一帧"
            className="flex size-8 items-center justify-center rounded-full border border-border/80 bg-background/45 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <StepForward className="size-3.5" />
          </button>
          <div className="ml-1 min-w-0">
            <p className="tabular-nums font-display text-2xl font-semibold leading-none tracking-wide">
              {formatLocalClock(frame.displayTime)}
              <span className="ml-2 align-middle text-[11px] font-medium text-muted-foreground">{relativeLabel}</span>
            </p>
            <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] leading-none text-muted-foreground">
              {isFuture ? (
                <span className="rounded-full border border-chart-2/35 bg-chart-2/8 px-2 py-0.5 font-medium text-chart-2">
                  外推估计 · 非雷达实况
                </span>
              ) : (
                <span className="rounded-full border border-primary/25 bg-primary/8 px-2 py-0.5 font-medium text-primary">
                  雷达实况
                </span>
              )}
              <span>
                {isFuture
                  ? `以 ${formatLocalClock(frames[NOW_INDEX]?.displayTime ?? frame.displayTime)} 实况为基准平移`
                  : `帧时刻 ${frame.radarTime ? formatLocalClock(frame.radarTime) : formatLocalClock(frame.displayTime)} · 15 分钟刻度对齐最近可用帧`}
              </span>
            </p>
          </div>
        </div>
        <p className="hidden text-right text-[10px] leading-relaxed text-muted-foreground sm:block">
          过去 2 小时 + 未来 60 分钟
          <br />
          外推仅表示雨团平移趋势，不代表新云团生成
        </p>
      </div>

      <div className="mt-3">
        <input
          type="range"
          min={0}
          max={Math.max(0, frames.length - 1)}
          step={1}
          value={safeIndex}
          onChange={(event) => onSelectFrame(Number(event.target.value))}
          aria-label="降水云团时间轴"
          aria-valuetext={`${relativeLabel} ${formatLocalClock(frame.displayTime)}${isFuture ? '，外推估计' : '，雷达实况'}`}
          className="rain-timeline-range"
          style={{ '--now-stop': `${nowStop}%` } as CSSProperties}
        />
        <div className="mt-0.5 flex justify-between px-0.5 text-[10px] text-muted-foreground">
          {TICK_LABELS.map((tick) => (
            <button
              key={tick.index}
              type="button"
              onClick={() => onSelectFrame(Math.min(frames.length - 1, tick.index))}
              className={cn(
                'rounded px-1 py-0.5 transition-colors hover:text-foreground',
                safeIndex === tick.index && 'font-semibold text-primary',
              )}
            >
              {tick.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}