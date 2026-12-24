import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { Map as LeafletMap } from 'leaflet';
import {
  CloudRain,
  Crosshair,
  LoaderCircle,
  MapPin,
  Minus,
  Plus,
  RefreshCw,
  Settings2,
  TriangleAlert,
} from 'lucide-react';
import DataSourceFooter from '@/components/DataSourceFooter';
import { Button } from '@/components/ui/button';
import { useWeather } from '@/context/weather-context';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import { formatLocalClock } from '@/lib/cycle';
import { RAIN_COLORS, RAIN_COLORS_COLORBLIND } from '@/lib/chart-colors';
import { gcj02ToWgs84, wgs84ToGcj02 } from '@/lib/geo';
import { RADAR_PAST_SLOTS } from '@/lib/radar';
import {
  DEFAULT_CLOUD_SETTINGS,
  readCloudSettings,
  readMapView,
  saveCloudSettings,
  writeMapView,
} from '@/lib/storage';
import { cn } from '@/lib/utils';
import { useOneTapLocate } from '@/pages/CloudMapPage/useOneTapLocate';
import { useRainTimeline } from '@/pages/CloudMapPage/useRainTimeline';
import CloudSettingsDialog from '@/pages/CloudMapPage/sections/CloudSettingsDialog';
import NearestRainPanel from '@/pages/CloudMapPage/sections/NearestRainPanel';
import RainCellPanel from '@/pages/CloudMapPage/sections/RainCellPanel';
import RainRadarMap from '@/pages/CloudMapPage/sections/RainRadarMap';
import RainTimeline from '@/pages/CloudMapPage/sections/RainTimeline';
import type { ICloudMapSettings } from '@/types/radar';


function subscribeCloudSettings(callback: () => void): () => void {
  window.addEventListener('ksy-cloud-settings', callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener('ksy-cloud-settings', callback);
    window.removeEventListener('storage', callback);
  };
}

function getColorBlindSnapshot(): boolean {
  return readCloudSettings().colorBlind;
}

const LEGEND_LABELS = ['0.1', '0.5', '2.5', '8', '16', '50+'];

interface ICloudUiState {
  locationId: string;
  frameIndex: number;
  playing: boolean;
  selectedCellId: string | null;
}

export default function CloudMapPage() {
  const { location, cycle, snapshot, alerts } = useWeather();
  const { meta, frames, status, error, partialError, analyzing, retry } = useRainTimeline(location, cycle.cycleKey);
  const locate = useOneTapLocate({ locationId: location.id, cycleKey: cycle.cycleKey, meta });
  const { startOneTap, startMapPick, clear: clearLocate, retry: retryLocate, pickManual, pickingOnMap } = locate;
  const localMode = locate.active;

  const [settings, setSettings] = useState<ICloudMapSettings>(() => readCloudSettings());
  const [ui, setUi] = useState<ICloudUiState>(() => ({
    locationId: location.id,
    frameIndex: RADAR_PAST_SLOTS - 1,
    playing: false,
    selectedCellId: null,
  }));
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [map, setMap] = useState<LeafletMap | null>(null);
  const [initialView] = useState(() => readMapView(location.id));
  const [focusTick, setFocusTick] = useState(0);
  const [playback, setPlayback] = useState<{ key: string; minute: number | null; playing: boolean }>({
    key: '',
    minute: null,
    playing: false,
  });
  const prefersReducedMotion = usePrefersReducedMotion();

  const sameLocation = ui.locationId === location.id;
  const playing = sameLocation && ui.playing;
  const selectedCellId = sameLocation ? ui.selectedCellId : null;
  const mapInitialCenter = useMemo<[number, number]>(
    () => initialView?.center ?? wgs84ToGcj02(location.latitude, location.longitude),
    [initialView, location.latitude, location.longitude],
  );
  const initialZoom = initialView?.zoom ?? 5;

  // Subscribe to external cloud-settings store (Appearance popover, this dialog, cross-tab storage).
  const globalColorBlind = useSyncExternalStore(subscribeCloudSettings, getColorBlindSnapshot, () => false);
  const effectiveSettings = useMemo<ICloudMapSettings>(
    () => ({ ...settings, colorBlind: globalColorBlind }),
    [settings, globalColorBlind],
  );
  const palette = effectiveSettings.colorBlind ? RAIN_COLORS_COLORBLIND : RAIN_COLORS;
  const safeFrameIndex = frames.length > 0 ? Math.min(Math.max(0, ui.frameIndex), frames.length - 1) : 0;
  const frame = frames[safeFrameIndex] ?? null;

  const visibleCells = useMemo(
    () => (frame?.cells ?? []).filter((cell) => cell.level >= settings.minLevel),
    [frame, settings.minLevel],
  );

  const playbackStart = useMemo(
    () => -Math.max(0, Math.round(Math.min(60, locate.analysis?.trackSpanMinutes ?? 0))),
    [locate.analysis],
  );
  const playbackEnd = locate.analysis?.futureHorizonMinutes ?? 0;
  const canStepPlayback = playbackEnd > playbackStart;
  const playbackKey = locate.analysis
    ? `${locate.analysis.cycleKey}:${locate.analysis.latestTime}:${locate.analysis.band?.id ?? 'none'}:${locate.analysis.center[0].toFixed(4)}:${locate.analysis.center[1].toFixed(4)}`
    : '';
  const playbackMinute = playback.key === playbackKey && playbackKey ? playback.minute : null;
  const playbackPlaying = playback.key === playbackKey && playbackKey ? playback.playing : false;

  const playbackMinuteRef = useRef<number | null>(playbackMinute);
  useEffect(() => {
    playbackMinuteRef.current = playbackMinute;
  }, [playbackMinute]);

  // Pause all timeline/trajectory playback when the page goes into the background so it never jumps on return.
  useEffect(() => {
    const onVisibilityChange = () => {
      if (!document.hidden) return;
      setPlayback((previous) => (previous.playing ? { ...previous, playing: false } : previous));
      setUi((previous) => (previous.playing ? { ...previous, playing: false } : previous));
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  // One continuous 12-second sweep across past track + future simulation (100 ms × 120 steps).
  // A new analysis changes playbackKey, which automatically invalidates old playback state.
  useEffect(() => {
    if (!playbackPlaying || !canStepPlayback || !playbackKey) return;
    const total = playbackEnd - playbackStart;
    const startMinute = playbackMinuteRef.current;
    let current = startMinute !== null ? Math.min(playbackEnd, Math.max(playbackStart, startMinute)) : playbackStart;
    const step = total / 120;
    const timer = window.setInterval(() => {
      current = Math.min(playbackEnd, current + step);
      setPlayback((previous) => (previous.key === playbackKey ? { ...previous, minute: current } : previous));
      if (current >= playbackEnd - 1e-6) {
        window.clearInterval(timer);
        setPlayback((previous) => (previous.key === playbackKey ? { ...previous, playing: false } : previous));
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, [playbackPlaying, playbackKey, canStepPlayback, playbackEnd, playbackStart]);

  const stopPlayback = useCallback(() => {
    setPlayback({ key: '', minute: null, playing: false });
  }, []);

  // When location succeeds, center on the user at zoom 8 (keep 7–10 if already there).
  useEffect(() => {
    if (!map || !locate.user) return;
    const center = wgs84ToGcj02(locate.user.lat, locate.user.lng);
    const zoom = map.getZoom();
    const targetZoom = zoom >= 7 && zoom <= 10 ? zoom : 8;
    if (prefersReducedMotion) map.setView(center, targetZoom, { animate: false });
    else map.flyTo(center, targetZoom, { duration: 0.65 });
  }, [map, locate.user, prefersReducedMotion]);

  useEffect(() => {
    if (!playing || frames.length < 2) return;
    const interval = window.setInterval(() => {
      setUi((previous) => {
        const base =
          previous.locationId === location.id
            ? previous
            : { ...previous, locationId: location.id, playing: false, selectedCellId: null };
        const current = Math.min(Math.max(0, base.frameIndex), frames.length - 1);
        return { ...base, frameIndex: (current + 1) % frames.length, selectedCellId: null };
      });
    }, Math.max(350, 1400 / settings.speed));
    return () => window.clearInterval(interval);
  }, [playing, frames.length, settings.speed, location.id]);

  const updateUi = useCallback(
    (patch: Partial<Pick<ICloudUiState, 'frameIndex' | 'playing' | 'selectedCellId'>>) => {
      setUi((previous) => {
        const base =
          previous.locationId === location.id
            ? previous
            : { ...previous, locationId: location.id, playing: false, selectedCellId: null };
        return { ...base, ...patch };
      });
    },
    [location.id],
  );

  const updateSettings = useCallback((next: ICloudMapSettings) => {
    setSettings(next);
    saveCloudSettings(next);
  }, []);


  const handleViewChange = useCallback(
    (center: [number, number], zoom: number) => {
      // Never persist map center while local mode is active: it would leak approximate user coordinates to localStorage.
      if (locate.active) return;
      writeMapView(location.id, { center, zoom });
    },
    [location.id, locate.active],
  );

  const handleMapClick = useCallback(
    (latGcj: number, lngGcj: number) => {
      if (pickingOnMap) {
        const [latWgs, lngWgs] = gcj02ToWgs84(latGcj, lngGcj);
        stopPlayback();
        pickManual(latWgs, lngWgs);
        return;
      }
      stopPlayback();
      updateUi({ selectedCellId: null });
    },
    [pickingOnMap, pickManual, stopPlayback, updateUi],
  );

  const handleSelectCell = useCallback(
    (cellId: string | null) => {
      stopPlayback();
      updateUi({ selectedCellId: cellId });
    },
    [stopPlayback, updateUi],
  );

  const handleOneTap = useCallback(() => {
    stopPlayback();
    startOneTap();
  }, [startOneTap, stopPlayback]);

  const handleStartMapPick = useCallback(() => {
    stopPlayback();
    startMapPick();
  }, [startMapPick, stopPlayback]);

  const handleClearLocate = useCallback(() => {
    stopPlayback();
    clearLocate();
  }, [clearLocate, stopPlayback]);

  const handleRetryLocate = useCallback(() => {
    stopPlayback();
    retryLocate();
  }, [retryLocate, stopPlayback]);

  const togglePlayback = useCallback(() => {
    if (prefersReducedMotion || !locate.analysis || !canStepPlayback || !playbackKey) return;
    if (playbackPlaying) {
      setPlayback((previous) => (previous.key === playbackKey ? { ...previous, playing: false } : previous));
      return;
    }
    updateUi({ playing: false });
    setPlayback({
      key: playbackKey,
      minute: playbackMinute === null || playbackMinute >= playbackEnd ? playbackStart : playbackMinute,
      playing: true,
    });
  }, [canStepPlayback, locate.analysis, playbackEnd, playbackKey, playbackMinute, playbackPlaying, playbackStart, prefersReducedMotion, updateUi]);

  const stepPlayback = useCallback(
    (deltaMinutes: number) => {
      if (!locate.analysis || !canStepPlayback || !playbackKey) return;
      setPlayback((previous) => {
        // 减少动效模式下没有自动播放，首次步进从“现在”(0) 起算：+5 即未来 5 分钟，−5 即过去 5 分钟。
        const base = previous.key === playbackKey && previous.minute !== null ? previous.minute : 0;
        return {
          key: playbackKey,
          minute: Math.min(playbackEnd, Math.max(playbackStart, base + deltaMinutes)),
          playing: false,
        };
      });
    },
    [canStepPlayback, locate.analysis, playbackEnd, playbackKey, playbackStart],
  );

  const handlePanelSelectCell = useCallback(
    (cellId: string | null) => {
      updateUi({ selectedCellId: cellId });
      if (cellId && map) {
        const cell = frame?.cells.find((item) => item.id === cellId);
        if (cell) {
          const center = wgs84ToGcj02(cell.centroid[0], cell.centroid[1]);
          if (prefersReducedMotion) map.setView(center, Math.max(map.getZoom(), 5), { animate: false });
          else map.flyTo(center, Math.max(map.getZoom(), 5), { duration: 0.6 });
        }
      }
    },
    [frame, map, prefersReducedMotion, updateUi],
  );

  const selectFrame = useCallback(
    (index: number) => {
      stopPlayback();
      updateUi({
        playing: false,
        frameIndex: Math.min(Math.max(0, index), Math.max(0, frames.length - 1)),
        selectedCellId: null,
      });
    },
    [frames.length, stopPlayback, updateUi],
  );

  const togglePlay = useCallback(() => {
    stopPlayback();
    if (frames.length < 2) return;
    if (playing) {
      updateUi({ playing: false });
      return;
    }
    updateUi({
      frameIndex: safeFrameIndex >= frames.length - 1 ? 0 : safeFrameIndex,
      selectedCellId: null,
      playing: true,
    });
  }, [frames.length, playing, safeFrameIndex, stopPlayback, updateUi]);

  const stepFrame = useCallback(
    (delta: number) => {
      if (frames.length < 2) return;
      stopPlayback();
      updateUi({
        playing: false,
        frameIndex: (safeFrameIndex + delta + frames.length) % frames.length,
        selectedCellId: null,
      });
    },
    [frames.length, safeFrameIndex, stopPlayback, updateUi],
  );

  const resetView = useCallback(() => {
    if (!map) return;
    if (locate.user) {
      const center = wgs84ToGcj02(locate.user.lat, locate.user.lng);
      const zoom = map.getZoom();
      if (prefersReducedMotion) map.setView(center, zoom >= 7 && zoom <= 10 ? zoom : 8, { animate: false });
      else map.flyTo(center, zoom >= 7 && zoom <= 10 ? zoom : 8, { duration: 0.7 });
      return;
    }
    const center = wgs84ToGcj02(location.latitude, location.longitude);
    if (prefersReducedMotion) map.setView(center, 5, { animate: false });
    else map.flyTo(center, 5, { duration: 0.7 });
  }, [locate.user, location.latitude, location.longitude, map, prefersReducedMotion]);

  const snapshotClock = formatLocalClock(snapshot?.generatedAt ?? cycle.cycleStart);
  const isFuture = frame?.kind === 'extrapolated';
  const selectedCell = visibleCells.find((cell) => cell.id === selectedCellId) ?? null;
  const busyLocating = locate.phase === 'locating' || locate.phase === 'analyzing';

  return (
    <div className="min-w-0 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[28px] font-bold leading-tight tracking-[-0.025em] text-foreground sm:text-[34px]">
            降水云团
          </h1>
          <p className="mt-1.5 max-w-2xl text-[14px] leading-relaxed text-muted-foreground">
            实时雷达回波、雨团边界与移动方向；一键定位离你最近的雨带及连续运动轨迹。
          </p>
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Button
            type="button"
            onClick={handleOneTap}
            aria-label="一键定位并查找最近雨带"
            className="rounded-full px-4 shadow-sm"
          >
            {busyLocating ? (
              <LoaderCircle className="size-4 motion-safe:animate-spin" />
            ) : (
              <Crosshair className="size-4" strokeWidth={2} />
            )}
            {locate.phase === 'locating'
              ? '定位中…'
              : locate.phase === 'analyzing'
                ? '追踪雨带…'
                : localMode
                  ? '重新定位'
                  : '一键定位'}
          </Button>

          <span className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[var(--fill-2)] px-3 text-[13px] font-medium text-foreground">
            <MapPin className="size-3.5 text-accent-text" strokeWidth={2} />
            {location.name}
          </span>

          <Button
            type="button"
            variant="outline"
            onClick={retry}
            disabled={status === 'loading'}
            className="rounded-full px-3.5"
          >
            <RefreshCw className={cn('size-3.5', status === 'loading' && 'motion-safe:animate-spin')} />
            刷新雨团
          </Button>

          <span className="hidden text-[12px] text-muted-foreground tabular-nums xl:inline" title="天气统一快照周期，雷达按自身节奏更新">
            {snapshotClock} 快照
          </span>
        </div>
      </div>

      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_360px] xl:gap-5 xl:grid-cols-[minmax(0,1fr)_390px]">
        <section className="flex min-w-0 flex-col gap-3" aria-label="降水雷达地图与时间轴">
          <div className="relative isolate h-[54dvh] scroll-mt-20 min-h-[400px] w-full min-w-0 overflow-hidden rounded-[22px] border border-card-border bg-card shadow-[var(--shadow-card)] sm:h-[60dvh] lg:h-[calc(100dvh-21rem)] lg:min-h-[470px]">
            <RainRadarMap
              location={location}
              meta={meta}
              frame={frame}
              settings={effectiveSettings}
              selectedCellId={selectedCellId}
              initialCenter={mapInitialCenter}
              initialZoom={initialZoom}
              user={locate.user}
              localMode={localMode}
              pickingOnMap={pickingOnMap}
              analysis={locate.analysis}
              playbackMinute={playbackMinute}
              reducedMotion={prefersReducedMotion}
              focusTick={focusTick}
              onSelectCell={handleSelectCell}
              onMapClick={handleMapClick}
              onViewChange={handleViewChange}
              onMapReady={setMap}
            />

            {alerts.length > 0 ? (
              <div className="glass-map-hud pointer-events-none absolute left-3 top-[128px] z-[650] hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium text-warning sm:left-auto sm:right-[4.5rem] sm:top-4 sm:flex">
                <TriangleAlert className="size-3.5" />
                官方预警 {alerts.length} 条
              </div>
            ) : null}

            {/* Map status HUD — functional layer glass with solid contrast backing */}
            <div className="glass-map-hud pointer-events-none absolute left-3 top-3 z-[700] w-[212px] max-w-[calc(100%-4.5rem)] rounded-[16px] p-3 sm:left-4 sm:top-4 sm:w-[248px] sm:p-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="flex min-w-0 items-center gap-1.5 text-[14px] font-semibold text-foreground">
                  <MapPin className="size-3.5 shrink-0 text-accent-text" strokeWidth={2} />
                  <span className="truncate">
                    {localMode
                      ? locate.user?.source === 'manual'
                        ? '手动选定位置'
                        : '我的位置'
                      : location.name}
                  </span>
                </p>
                <span
                  className={cn(
                    'shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold',
                    localMode || isFuture
                      ? 'bg-warning/12 text-warning'
                      : 'bg-[color-mix(in_srgb,var(--accent-fill)_12%,var(--card))] text-accent-text',
                  )}
                >
                  {localMode
                    ? locate.phase === 'picking'
                      ? '地图选点'
                      : busyLocating
                        ? '追踪中'
                        : '局部追雨'
                    : frame
                      ? isFuture
                        ? '外推估计'
                        : '实况'
                      : '加载中'}
                </span>
              </div>
              <p className="mt-1.5 text-[12px] leading-relaxed text-muted-foreground">
                {localMode ? (
                  locate.analysis ? (
                    <>
                      实况基准 {formatLocalClock(locate.analysis.latestTime)} · 最近雨带{' '}
                      <span className="font-semibold text-foreground">
                        {Math.round(locate.analysis.nearestDistanceKm)} km
                      </span>
                    </>
                  ) : locate.phase === 'picking' ? (
                    '在地图上点一下，选作我的位置'
                  ) : locate.phase === 'locating' ? (
                    '正在获取你的位置…'
                  ) : locate.errorMessage ? (
                    locate.errorMessage
                  ) : (
                    '正在追踪最近雨带…'
                  )
                ) : frame ? (
                  <>
                    {formatLocalClock(frame.displayTime)} · 成规模雨团{' '}
                    <span className="font-semibold text-foreground">{visibleCells.length} 个</span>
                  </>
                ) : (
                  '正在获取雷达实况…'
                )}
              </p>
              {analyzing && frame ? (
                <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <LoaderCircle className="size-3 motion-safe:animate-spin" />
                  正在补齐其余时间轴帧…
                </p>
              ) : null}
              {frame ? (
                <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
                  {isFuture
                    ? '按最新雨团移动向量平移外推，仅供趋势参考。'
                    : '显示达到面积阈值的降雨回波与强度估测。'}
                </p>
              ) : null}
            </div>

            {/* Apple Maps style zoom & HUD buttons — 44x44pt targets */}
            <div className="absolute right-3 top-3 z-[800] flex flex-col items-center gap-2 sm:right-4 sm:top-4">
              <div className="glass-map-hud flex flex-col items-center overflow-hidden rounded-full">
                <button
                  type="button"
                  onClick={() => map?.zoomIn()}
                  aria-label="放大地图"
                  className="flex size-11 items-center justify-center text-foreground transition-colors hover:bg-[var(--fill-1)] active:bg-[var(--fill-2)]"
                >
                  <Plus className="size-[18px]" strokeWidth={2} />
                </button>
                <span className="h-px w-5 bg-[var(--separator-strong)] opacity-50" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => map?.zoomOut()}
                  aria-label="缩小地图"
                  className="flex size-11 items-center justify-center text-foreground transition-colors hover:bg-[var(--fill-1)] active:bg-[var(--fill-2)]"
                >
                  <Minus className="size-[18px]" strokeWidth={2} />
                </button>
              </div>
              <button
                type="button"
                onClick={resetView}
                aria-label={locate.user ? '回到我的位置' : '回到当前城市'}
                title={locate.user ? '回到我的位置' : '回到当前城市'}
                className="glass-map-hud flex size-11 items-center justify-center rounded-full text-foreground transition-transform active:scale-95"
              >
                <Crosshair className="size-[18px]" strokeWidth={2} />
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label="打开云图显示设置"
                title="云图显示设置"
                className="glass-map-hud flex size-11 items-center justify-center rounded-full text-foreground transition-transform active:scale-95"
              >
                <Settings2 className="size-[18px]" strokeWidth={1.9} />
              </button>
            </div>

            <div className="glass-map-hud pointer-events-none absolute bottom-8 left-3 z-[700] hidden rounded-[14px] px-3 py-2.5 sm:bottom-3 sm:block">
              <p className="flex items-center justify-between gap-4 text-[11px] text-muted-foreground">
                <span>估测雨强 mm/h</span>
                <span>颜色越暖越强</span>
              </p>
              <div className="mt-1.5 flex items-center gap-2.5">
                {LEGEND_LABELS.map((label, index) => (
                  <span key={label} className="flex items-center gap-1 text-[11px] font-medium text-foreground tabular-nums">
                    <span
                      className="size-2.5 rounded-full"
                      style={{ backgroundColor: palette[index + 1] ?? palette[1] }}
                    />
                    {label}
                  </span>
                ))}
              </div>
              {localMode && locate.analysis ? (
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[var(--separator)] pt-2 text-[11px] text-foreground">
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block h-0.5 w-4 rounded-full bg-[var(--accent-fill)]" />
                    实况轨迹
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block h-0 w-4 border-t-2 border-dashed border-[var(--accent-text)]" />
                    外推轨迹
                  </span>
                </div>
              ) : null}
            </div>

            <p className="glass-map-hud pointer-events-none absolute bottom-2.5 right-3 z-[700] rounded-full px-2 py-0.5 text-[10px] text-muted-foreground">
              © 高德地图 · 雷达 RainViewer
            </p>

            {status === 'loading' && frames.length === 0 ? (
              <div className="glass-map-hud pointer-events-none absolute bottom-14 left-1/2 z-[750] flex -translate-x-1/2 items-center gap-2 rounded-full px-3.5 py-2 text-[12px] font-medium text-foreground sm:bottom-4 sm:text-[13px]">
                <LoaderCircle className="size-3.5 shrink-0 text-accent-text motion-safe:animate-spin" />
                <span className="whitespace-nowrap">正在获取雷达实况并分析雨团…</span>
              </div>
            ) : null}

            {status === 'error' && frames.length === 0 ? (
              <div className="pointer-events-none absolute inset-0 z-[850] flex items-center justify-center px-5 pt-12">
                <div className="sky-card pointer-events-auto max-w-xs px-5 py-5 text-center sm:max-w-sm sm:px-6 sm:py-7">
                  <CloudRain className="mx-auto size-7 text-destructive" strokeWidth={1.8} />
                  <h2 className="mt-3 text-[18px] font-semibold text-foreground">暂时取不到降水雷达</h2>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{error ?? '请稍后重试'}</p>
                  <Button type="button" onClick={retry} className="mt-5 rounded-full px-5">
                    <RefreshCw className="size-3.5" />
                    重新加载
                  </Button>
                </div>
              </div>
            ) : null}
          </div>

          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto overscroll-x-contain rounded-[14px] border border-card-border bg-card px-3 py-2 text-[11px] text-muted-foreground sm:hidden">
            <span className="shrink-0">雨强 mm/h</span>
            {LEGEND_LABELS.map((label, index) => (
              <span key={label} className="flex shrink-0 items-center gap-1 font-medium text-foreground tabular-nums">
                <span
                  className="size-2.5 rounded-full"
                  style={{ backgroundColor: palette[index + 1] ?? palette[1] }}
                />
                {label}
              </span>
            ))}
          </div>

          {localMode && locate.analysis ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[14px] border border-card-border bg-card px-3 py-2 text-[11px] text-foreground sm:hidden">
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-0.5 w-4 rounded-full bg-[var(--accent-fill)]" />
                实况轨迹
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-0 w-4 border-t-2 border-dashed border-[var(--accent-text)]" />
                外推轨迹
              </span>
            </div>
          ) : null}

          {frame ? (
            <RainTimeline
              frames={frames}
              frameIndex={safeFrameIndex}
              playing={playing}
              onSelectFrame={selectFrame}
              onTogglePlay={togglePlay}
              onStep={stepFrame}
            />
          ) : (
            <div className="sky-card px-4 py-5 text-center text-[13px] text-muted-foreground">
              {status === 'error' ? '时间轴将在重新加载后出现' : '正在准备降水云团时间轴…'}
            </div>
          )}
        </section>

        <div className="flex min-w-0 flex-col gap-4">
          <NearestRainPanel
            phase={locate.phase}
            user={locate.user}
            analysis={locate.analysis}
            errorMessage={locate.errorMessage}
            notice={locate.notice}
            stale={Boolean(locate.analysis && locate.analysis.cycleKey !== cycle.cycleKey)}
            reducedMotion={prefersReducedMotion}
            playbackMinute={playbackMinute}
            playbackPlaying={playbackPlaying}
            hasAlerts={alerts.length > 0}
            onPlayToggle={togglePlayback}
            onStepPlayback={stepPlayback}
            onFocusBand={() => setFocusTick((tick) => tick + 1)}
            onClear={handleClearLocate}
            onRetry={handleRetryLocate}
            onPickOnMap={handleStartMapPick}
            onCityView={handleClearLocate}
          />
          <RainCellPanel
            frame={frame}
            cells={visibleCells}
            selectedCellId={selectedCell?.id ?? selectedCellId}
            colorBlind={effectiveSettings.colorBlind}
            analyzing={analyzing}
            timelineStatus={status}
            timelineError={error}
            partialError={partialError}
            onSelectCell={handlePanelSelectCell}
            onRetry={retry}
          />
        </div>
      </div>

      <div className="rounded-[16px] bg-[var(--fill-1)] px-4 py-3 text-[12px] leading-relaxed text-muted-foreground">
        底图为高德公开栅格瓦片（WGS84 → GCJ-02 对齐），降水回波来自 RainViewer；雨团面积、跨度与雨强由雷达像素分类估测。一键追雨仅在你点击时读取一次位置并只保存在本页内存；过去轨迹来自实况帧匹配，未来 60 分钟为本地连续外推估计，不代表官方预报。
      </div>

      <DataSourceFooter />

      <CloudSettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        settings={effectiveSettings}
        onChange={updateSettings}
        onReset={() => updateSettings({ ...DEFAULT_CLOUD_SETTINGS })}
      />
    </div>
  );
}
