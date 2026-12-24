import {
  CloudRain,
  Crosshair,
  LoaderCircle,
  MapPin,
  Navigation,
  Pause,
  Play,
  RefreshCw,
  Target,
  TriangleAlert,
  X,
} from 'lucide-react';
import { formatLocalClock, formatLocalDateTime } from '@/lib/cycle';
import { cn } from '@/lib/utils';
import type { IUserPosition, LocatePhase } from '@/pages/CloudMapPage/useOneTapLocate';
import type { ArrivalLevel, ILocalRainAnalysis, RainConfidence } from '@/types/radar';

interface NearestRainPanelProps {
  phase: LocatePhase;
  user: IUserPosition | null;
  analysis: ILocalRainAnalysis | null;
  errorMessage: string | null;
  notice: string | null;
  stale: boolean;
  reducedMotion: boolean;
  playbackMinute: number | null;
  playbackPlaying: boolean;
  hasAlerts: boolean;
  onPlayToggle: () => void;
  onStepPlayback: (deltaMinutes: number) => void;
  onFocusBand: () => void;
  onClear: () => void;
  onRetry: () => void;
  onPickOnMap: () => void;
  onCityView: () => void;
}

const LEVEL_LABEL: Record<ArrivalLevel, string> = {
  impacting: '正在影响',
  high: '高 · 可能到达',
  medium: '中 · 有可能',
  low: '低 · 概率较低',
  unlikely: '基本不会',
};

const CONFIDENCE_LABEL: Record<RainConfidence, string> = {
  high: '高',
  medium: '中',
  low: '低',
};

function levelClass(level: ArrivalLevel): string {
  if (level === 'impacting') return 'border-destructive/45 bg-destructive/12 text-destructive';
  if (level === 'high') return 'border-chart-2/50 bg-chart-2/12 text-chart-2';
  if (level === 'medium') return 'border-warning/45 bg-warning/12 text-warning';
  if (level === 'low') return 'border-primary/35 bg-[color-mix(in_srgb,var(--accent-fill)_10%,var(--card))] text-accent-text';
  return 'border-border bg-[var(--fill-1)] text-muted-foreground';
}

function playbackLabel(minute: number): string {
  if (minute < -0.5) return `过去 ${Math.round(Math.abs(minute))} 分钟`;
  if (minute > 0.5) return `未来 ${Math.round(minute)} 分钟`;
  return '现在';
}

function ErrorActions({
  onRetry,
  onPickOnMap,
  onCityView,
}: {
  onRetry: () => void;
  onPickOnMap: () => void;
  onCityView: () => void;
}) {
  return (
    <div className="mt-4 flex flex-wrap gap-2">
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
      >
        <RefreshCw className="size-3.5" />
        重试
      </button>
      <button
        type="button"
        onClick={onPickOnMap}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-[var(--fill-1)] px-3.5 py-2 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
      >
        <Crosshair className="size-3.5" />
        在地图上点选位置
      </button>
      <button
        type="button"
        onClick={onCityView}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-[var(--fill-1)] px-3.5 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
      >
        继续按城市查看
      </button>
    </div>
  );
}

export default function NearestRainPanel({
  phase,
  user,
  analysis,
  errorMessage,
  notice,
  stale,
  reducedMotion,
  playbackMinute,
  playbackPlaying,
  hasAlerts,
  onPlayToggle,
  onStepPlayback,
  onFocusBand,
  onClear,
  onRetry,
  onPickOnMap,
  onCityView,
}: NearestRainPanelProps) {
  if (phase === 'idle') return null;

  const arrival = analysis?.arrival ?? null;
  const band = analysis?.band ?? null;
  const fit = analysis?.fit ?? null;
  const sourceLabel = user?.source === 'manual' ? '手动选定位置' : '我的位置';
  const accuracyLow = user?.source === 'gps' && user.accuracyM !== null && user.accuracyM > 500;
  const canPlay = Boolean(analysis && (analysis.track.length >= 2 || analysis.future.length >= 2));
  const horizon = analysis?.futureHorizonMinutes ?? 0;
  const startMinute = -Math.max(0, Math.round(Math.min(60, analysis?.trackSpanMinutes ?? 0)));
  const endMinute = horizon;
  const canStep = endMinute > startMinute;

  return (
    <aside className="sky-card min-w-0 max-w-full overflow-hidden p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-[10px] font-semibold tracking-normal text-accent-text">
            ONE-TAP RAIN CHASE · 最近雨带
          </p>
          <h2 className="mt-1 flex flex-wrap items-center gap-2 text-base font-semibold sm:text-lg">
            一键追雨
            {analysis?.weakOnly ? (
              <span className="rounded-full border border-warning/35 bg-warning/10 px-2 py-0.5 text-[10px] font-medium text-warning">
                零散弱回波
              </span>
            ) : null}
            {stale ? (
              <span className="rounded-full border border-border bg-[var(--fill-1)] px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                缓存数据 · 非实时
              </span>
            ) : null}
          </h2>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5 text-accent-text" />
              {phase === 'locating' || phase === 'analyzing' || phase === 'picking' ? '我的位置' : sourceLabel}
            </span>
            {accuracyLow ? <span className="text-warning">定位精度较低</span> : null}
            {user?.source === 'gps' && user.accuracyM !== null && !accuracyLow ? (
              <span>精度约 ±{Math.round(user.accuracyM)} m</span>
            ) : null}
          </p>
        </div>
        <button
          type="button"
          onClick={onClear}
          aria-label="清除定位并退出追雨"
          title="清除定位"
          className="flex size-11 shrink-0 items-center justify-center rounded-full border border-border bg-[var(--fill-1)] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
        >
          <X className="size-4" />
        </button>
      </div>

      {phase === 'locating' || phase === 'picking' || phase === 'analyzing' ? (
        <div className="mt-4 rounded-2xl border border-border/70 bg-[var(--fill-1)] px-4 py-5 text-center">
          {phase === 'picking' ? (
            <Crosshair className="mx-auto size-6 text-accent-text" />
          ) : (
            <LoaderCircle className="mx-auto size-6 motion-safe:animate-spin text-accent-text" />
          )}
          <p className="mt-2 text-sm font-medium">
            {phase === 'locating'
              ? '正在获取你的位置…'
              : phase === 'picking'
                ? '请在地图上点一下'
                : '正在追踪最近雨带…'}
          </p>
          <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
            {phase === 'picking'
              ? '点选的位置只作为本次「我的位置」使用，标记会显示为「手动选定位置」。'
              : phase === 'locating'
                ? '只在你点击后请求一次定位，不后台跟踪；最长等待 10 秒。'
                : errorMessage ?? '由近到远搜索三档雷达视野，并匹配最近 9 帧实况轨迹。'}
          </p>
          {phase === 'picking' ? (
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={onCityView}
                className="inline-flex min-h-11 items-center rounded-full border border-border bg-[var(--fill-1)] px-3.5 py-2 text-xs font-medium text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                继续按城市查看
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {phase === 'permission-denied' ||
      phase === 'unavailable' ||
      phase === 'timeout' ||
      phase === 'insecure' ||
      phase === 'unsupported' ||
      phase === 'error' ? (
        <div className="mt-4 rounded-2xl border border-warning/35 bg-warning/8 px-4 py-4">
          <div className="flex items-start gap-2">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" />
            <div className="min-w-0">
              <p className="text-sm font-semibold">
                {phase === 'error' ? '追踪最近雨带失败' : '无法获取定位'}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {errorMessage ?? '请重试，或在地图上点一下选作你的位置。'}
              </p>
            </div>
          </div>
          <ErrorActions onRetry={onRetry} onPickOnMap={onPickOnMap} onCityView={onCityView} />
        </div>
      ) : null}

      {phase === 'empty' ? (
        <div className="mt-4 rounded-2xl border border-dashed border-border bg-[var(--fill-1)] px-4 py-5 text-center">
          <CloudRain className="mx-auto size-6 text-muted-foreground" strokeWidth={1.6} />
          <p className="mt-2 text-sm font-medium">以你为中心约 1200 km 内暂未发现正在下雨的雨带</p>
          <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
            三档雷达视野均未找到达到 30 km² 的降雨回波；不编造、不用云量替代降水。
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground"
            >
              <RefreshCw className="size-3.5" />
              重新定位
            </button>
            <button
              type="button"
              onClick={onPickOnMap}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-[var(--fill-1)] px-3.5 py-2 text-xs font-medium text-foreground hover:bg-secondary"
            >
              <Crosshair className="size-3.5" />
              在地图上点选位置
            </button>
            <button
              type="button"
              onClick={onCityView}
              className="inline-flex min-h-11 items-center rounded-full border border-border bg-[var(--fill-1)] px-3.5 py-2 text-xs font-medium text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              按城市查看
            </button>
          </div>
        </div>
      ) : null}

      {phase === 'ready' && analysis && band && arrival ? (
        <div className="mt-4 space-y-4">
          <div className={cn('rounded-2xl border px-3.5 py-3.5', levelClass(arrival.level))}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-full border border-current/25 bg-[var(--fill-1)] px-2.5 py-1 text-[10px] font-semibold">
                {LEVEL_LABEL[arrival.level]}
              </span>
              <span className="text-[10px] font-medium opacity-85">
                轨迹置信度：{CONFIDENCE_LABEL[arrival.confidence]}
              </span>
            </div>
            <p className="mt-2.5 text-[15px] font-semibold leading-snug text-foreground">
              {arrival.headline}
            </p>
            <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">{arrival.basis}</p>
          </div>

          <div>
            <p className="text-[10px] font-medium tracking-normal text-muted-foreground">未来 {analysis.arrival.horizonMinutes || 60} 分钟 · 距你距离</p>
            <div className="mt-2 grid grid-cols-5 gap-1.5">
              {arrival.timeline.map((point) => {
                const isNow = point.minute === 0;
                const near = point.distanceKm !== null && point.distanceKm <= 3;
                return (
                  <div
                    key={point.minute}
                    className={cn(
                      'min-w-0 rounded-xl border px-1.5 py-2 text-center',
                      near
                        ? 'border-warning/45 bg-warning/10'
                        : isNow
                          ? 'border-primary/35 bg-[color-mix(in_srgb,var(--accent-fill)_10%,var(--card))]'
                          : 'border-border/70 bg-[var(--fill-1)]',
                    )}
                  >
                    <p className="text-[10px] text-muted-foreground">{isNow ? '现在' : `+${point.minute}`}</p>
                    <p className={cn('mt-1 truncate text-xs font-semibold tabular-nums', near && 'text-warning')}>
                      {point.distanceKm === null
                        ? '—'
                        : point.distanceKm <= 0.05
                          ? '雨带内'
                          : `${Math.round(point.distanceKm)} km`}
                    </p>
                  </div>
                );
              })}
            </div>
            {analysis.arrival.horizonMinutes > 0 && analysis.arrival.horizonMinutes < 60 ? (
              <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">
                当前轨迹为参考档（有效样本 2–3 帧），只保守外推未来 {analysis.arrival.horizonMinutes} 分钟，其余时段不强行预测。
              </p>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-x-3 gap-y-3 rounded-2xl border border-border/70 bg-[var(--fill-1)] p-3.5">
            <div className="min-w-0">
              <p className="text-[10px] text-muted-foreground">边界距离 / 方位</p>
              <p className="mt-0.5 truncate text-sm font-semibold tabular-nums">
                {analysis.nearestDistanceKm <= 0.05
                  ? `0 km · ${analysis.bearingLabel}`
                  : `${Math.round(analysis.nearestDistanceKm)} km · ${analysis.bearingLabel}`}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[10px] text-muted-foreground">移向 / 移速</p>
              <p className="mt-0.5 truncate text-sm font-semibold tabular-nums">
                {fit?.stationary ? '几乎静止' : fit ? `${fit.directionLabel} ${Math.round(fit.speedKmh)} km/h` : '样本不足'}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[10px] text-muted-foreground">雨带面积</p>
              <p className="mt-0.5 truncate text-sm font-semibold tabular-nums">
                {band.areaKm2.toLocaleString('zh-CN')} km²
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[10px] text-muted-foreground">最大 / 平均雨强</p>
              <p className="mt-0.5 truncate text-sm font-semibold tabular-nums">
                {band.maxRate.toFixed(1)} / {band.avgRate.toFixed(1)} mm/h
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[10px] text-muted-foreground">有效帧数 / 轨迹</p>
              <p className="mt-0.5 truncate text-sm font-semibold tabular-nums">
                {analysis.track.length} 帧 ·{' '}
                {analysis.trackGrade === 'stable' ? '轨迹稳定' : analysis.trackGrade === 'reference' ? '轨迹参考' : '样本不足'}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[10px] text-muted-foreground">快照时间 / 档位</p>
              <p className="mt-0.5 truncate text-sm font-semibold tabular-nums">
                {formatLocalDateTime(analysis.latestTime)} · z{analysis.zoomTier}
              </p>
            </div>
          </div>

          {analysis.trackBroken ? (
            <p className="rounded-xl border border-warning/30 bg-warning/8 px-3 py-2 text-[11px] leading-relaxed text-foreground">
              轨迹样本不连续：只展示最近连续段，断开的历史帧没有强行连线。
            </p>
          ) : null}
          {notice ? (
            <p className="rounded-xl border border-border/70 bg-[var(--fill-1)] px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
              {notice}
            </p>
          ) : null}

          {playbackMinute !== null ? (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-chart-2/30 bg-chart-2/8 px-3.5 py-2.5 text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-medium text-foreground/90">
                <Navigation className="size-3.5 text-chart-2" />
                {playbackLabel(playbackMinute)}
              </span>
              <span className="tabular-nums text-muted-foreground">
                {formatLocalClock(analysis.latestTime + playbackMinute * 60000)}
              </span>
            </div>
          ) : null}

          <div className="flex flex-wrap gap-2">
            {reducedMotion ? (
              <>
                <button
                  type="button"
                  onClick={() => onStepPlayback(-5)}
                  disabled={!canStep}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-[var(--fill-1)] px-3.5 py-2 text-xs font-medium text-foreground transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-45"
                >
                  −5 分钟
                </button>
                <button
                  type="button"
                  onClick={() => onStepPlayback(5)}
                  disabled={!canStep}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-[var(--fill-1)] px-3.5 py-2 text-xs font-medium text-foreground transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-45"
                >
                  +5 分钟
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onPlayToggle}
                disabled={!canPlay}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {playbackPlaying ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
                {playbackPlaying ? '暂停轨迹' : '播放追雨轨迹'}
              </button>
            )}
            <button
              type="button"
              onClick={onFocusBand}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-[var(--fill-1)] px-3.5 py-2 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
            >
              <Target className="size-3.5" />
              聚焦雨带
            </button>
            <button
              type="button"
              onClick={onClear}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-[var(--fill-1)] px-3.5 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              <X className="size-3.5" />
              清除定位
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--separator)] pt-3 text-[10px] leading-relaxed text-muted-foreground">
            {hasAlerts ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-warning/35 bg-warning/10 px-2 py-0.5 font-medium text-warning">
                <TriangleAlert className="size-3" />
                官方预警优先
              </span>
            ) : null}
            <span>
              基于雷达回波外推的估算（{analysis.sourceNote}），不代表官方预报；请以官方预警为准。
            </span>
          </div>
        </div>
      ) : null}

    </aside>
  );
}
