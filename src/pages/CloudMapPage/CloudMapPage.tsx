import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { useWeather } from '@/context/weather-context';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import { formatLocalClock } from '@/lib/cycle';
import { RAIN_COLORS, RAIN_COLORS_COLORBLIND } from '@/lib/chart-colors';
import { gcj02ToWgs84, wgs84ToGcj02 } from '@/lib/geo';
import { RADAR_PAST_SLOTS } from '@/lib/radar';
import {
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

  const palette = settings.colorBlind ? RAIN_COLORS_COLORBLIND : RAIN_COLORS;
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

  return (
    <main className="min-w-0 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="font-display text-[11px] font-semibold tracking-[0.22em] text-primary">
            OBSERVATION · PRECIPITATION
          </p>
          <h1 className="mt-1 text-2xl font-semibold sm:text-[28px]">降水云团</h1>
          <p className="mt-1 max-w-3xl text-sm leading-relaxed text-muted-foreground">
            默认只看正在下雨的云团：降水回波、雨团边界、面积、雨势与移动；点击「一键定位」找出离你最近的雨带、过去轨迹与未来 60 分钟连续外推。
          </p>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
          <button
            type="button"
            onClick={handleOneTap}
            aria-label="一键定位并查找最近雨带"
            className={cn(
              'inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-all',
              localMode
                ? 'bg-primary text-primary-foreground shadow-[0_8px_24px_-12px_rgba(62,224,196,0.85)] hover:opacity-95'
                : 'border border-primary/45 bg-primary/10 text-primary hover:bg-primary/15',
            )}
          >
            {locate.phase === 'locating' || locate.phase === 'analyzing' ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : (
              <Crosshair className="size-4" />
            )}
            {locate.phase === 'locating'
              ? '定位中…'
              : locate.phase === 'analyzing'
                ? '追踪雨带…'
                : localMode
                  ? '重新定位'
                  : '一键定位'}
          </button>
          <span className="flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-card/70 px-3 py-1.5 text-foreground/85">
            <MapPin className="size-3.5 text-primary" />
            {location.name}
          </span>
          <span className="rounded-full border border-border bg-card/70 px-3 py-1.5" title="天气统一快照周期，雷达按自身节奏更新">
            {snapshotClock} 快照 · {cycle.cycleKey === snapshot?.cycleKey ? '当前周期' : '等待更新'}
          </span>
          <button
            type="button"
            onClick={retry}
            disabled={status === 'loading'}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card/70 px-3 py-1.5 text-foreground/85 transition-colors hover:bg-secondary disabled:cursor-wait disabled:opacity-60"
          >
            <RefreshCw className={cn('size-3.5', status === 'loading' && 'animate-spin')} />
            刷新雨团
          </button>
        </div>
      </div>

      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_390px]">
        <section className="flex min-w-0 flex-col gap-3">
          <div className="relative isolate h-[54dvh] min-h-[390px] w-full min-w-0 overflow-hidden rounded-[26px] border border-border bg-background sm:h-[60dvh] lg:h-[calc(100dvh-21rem)] lg:min-h-[470px]">
            <RainRadarMap
              location={location}
              meta={meta}
              frame={frame}
              settings={settings}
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
              <div className="pointer-events-none absolute left-3 top-3 z-[650] hidden max-w-[calc(100%-6rem)] items-center gap-1.5 rounded-full border border-warning/40 bg-warning/12 px-2.5 py-1 text-[10px] font-medium text-warning backdrop-blur-xl sm:left-auto sm:right-[4.75rem] sm:top-4 sm:flex">
                <TriangleAlert className="size-3.5" />
                官方预警 {alerts.length} 条
              </div>
            ) : null}

            <div className="pointer-events-none absolute left-3 top-3 z-[700] w-[224px] max-w-[calc(100%-7.5rem)] rounded-2xl border border-border/80 bg-card/88 p-3 shadow-lg backdrop-blur-xl sm:left-4 sm:top-4 sm:w-[256px] sm:p-3.5">
              <p className="font-display text-[10px] font-semibold tracking-[0.2em] text-primary">
                PRECIP CELLS · LIVE RADAR
              </p>
              <p className="mt-1.5 flex min-w-0 items-center gap-1.5 text-sm font-semibold">
                <MapPin className="size-4 shrink-0 text-primary" />
                <span className="truncate">
                  {localMode
                    ? locate.user?.source === 'manual'
                      ? '手动选定位置'
                      : '我的位置'
                    : location.name}
                </span>
                <span
                  className={cn(
                    'ml-auto shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium',
                    localMode || isFuture
                      ? 'border-chart-2/35 bg-chart-2/8 text-chart-2'
                      : 'border-primary/25 bg-primary/8 text-primary',
                  )}
                >
                  {localMode
                    ? locate.phase === 'picking'
                      ? '地图选点'
                      : locate.phase === 'analyzing' || locate.phase === 'locating'
                        ? '追踪中'
                        : '局部追雨'
                    : frame
                      ? isFuture
                        ? '外推估计'
                        : '雷达实况'
                      : '加载中'}
                </span>
              </p>
              <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
                {localMode ? (
                  locate.analysis ? (
                    <>
                      实况基准 {formatLocalClock(locate.analysis.latestTime)} · 最近雨带{' '}
                      <span className="font-medium text-foreground/85">
                        {Math.round(locate.analysis.nearestDistanceKm)} km
                      </span>{' '}
                      · 外推估计 · 非实况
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
                    <span className="font-medium text-foreground/85">{visibleCells.length} 个</span>
                    {frame.kind === 'observed' && frame.radarTime ? ` · 雷达帧 ${formatLocalClock(frame.radarTime)}` : ''}
                  </>
                ) : (
                  '正在获取雷达实况…'
                )}
              </p>
              {analyzing && frame ? (
                <p className="mt-1.5 flex items-center gap-1.5 text-[10px] text-muted-foreground">
                  <LoaderCircle className="size-3 animate-spin" />
                  正在补齐其余时间轴帧…
                </p>
              ) : null}
              {frame ? (
                <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground/80">
                  {isFuture
                    ? '外推帧按最新实况雨团的移动向量平移，仅供趋势参考。'
                    : '只显示达到面积阈值的降雨回波；云团覆盖面积待卫星云顶数据接入。'}
                </p>
              ) : null}
            </div>

            <div className="absolute right-3 top-3 z-[800] flex flex-col items-center gap-2 sm:right-4 sm:top-4">
              <div className="flex flex-col overflow-hidden rounded-full border border-border/80 bg-card/90 shadow-lg backdrop-blur-xl">
                <button
                  type="button"
                  onClick={() => map?.zoomIn()}
                  aria-label="放大地图"
                  className="flex size-9 items-center justify-center text-foreground/85 transition-colors hover:bg-secondary"
                >
                  <Plus className="size-4" />
                </button>
                <span className="mx-2 h-px bg-border/70" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => map?.zoomOut()}
                  aria-label="缩小地图"
                  className="flex size-9 items-center justify-center text-foreground/85 transition-colors hover:bg-secondary"
                >
                  <Minus className="size-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={resetView}
                aria-label={locate.user ? '回到我的位置' : '回到当前城市'}
                title={locate.user ? '回到我的位置' : '回到当前城市'}
                className="flex size-11 items-center justify-center rounded-full border border-border/80 bg-card/90 text-foreground/85 shadow-lg backdrop-blur-xl transition-colors hover:bg-secondary"
              >
                <Crosshair className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label="打开云图显示设置"
                title="云图显示设置"
                className="flex size-11 items-center justify-center rounded-full border border-primary/30 bg-card/90 text-primary shadow-lg backdrop-blur-xl transition-colors hover:bg-secondary"
              >
                <Settings2 className="size-4" />
              </button>
            </div>

            <div className="pointer-events-none absolute bottom-3 left-3 z-[700] hidden rounded-xl border border-border/75 bg-card/88 px-3 py-2 shadow-lg backdrop-blur-xl sm:block">
              <p className="flex items-center justify-between gap-4 text-[10px] text-muted-foreground">
                <span>估测雨强 mm/h</span>
                <span>颜色越暖越强</span>
              </p>
              <div className="mt-1.5 flex items-center gap-2.5">
                {LEGEND_LABELS.map((label, index) => (
                  <span key={label} className="flex items-center gap-1 text-[10px] text-foreground/80">
                    <span
                      className="size-2 rounded-full"
                      style={{ backgroundColor: palette[index + 1] ?? palette[1] }}
                    />
                    {label}
                  </span>
                ))}
              </div>
              {localMode && locate.analysis ? (
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border/55 pt-1.5 text-[10px] text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block h-0.5 w-4 rounded-full bg-primary" />
                    实况轨迹
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block h-0 w-4 border-t-2 border-dashed border-chart-2" />
                    外推轨迹 · 非实况
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block size-2 rounded-sm bg-chart-3/35" />
                    不确定走廊
                  </span>
                </div>
              ) : null}
            </div>

            <p className="pointer-events-none absolute bottom-3 right-3 z-[700] rounded-full bg-background/65 px-2.5 py-1 text-[10px] text-muted-foreground backdrop-blur">
              © 高德地图 · 雷达 RainViewer
            </p>

            {status === 'loading' && frames.length === 0 ? (
              <div className="absolute inset-0 z-[900] flex items-center justify-center bg-background/70 px-5 backdrop-blur-[2px]">
                <div className="flex flex-col items-center gap-3 text-center">
                  <LoaderCircle className="size-7 animate-spin text-primary" />
                  <div>
                    <p className="text-sm font-medium">正在获取雷达实况并分析雨团…</p>
                    <p className="mt-1 text-xs text-muted-foreground">先解析当前实况帧，再补齐过去 2 小时与未来外推</p>
                  </div>
                </div>
              </div>
            ) : null}

            {status === 'error' && frames.length === 0 ? (
              <div className="absolute inset-0 z-[900] flex items-center justify-center bg-background/80 px-5 backdrop-blur-sm">
                <div className="max-w-sm rounded-[24px] border border-border bg-card px-5 py-6 text-center shadow-xl">
                  <CloudRain className="mx-auto size-7 text-destructive" strokeWidth={1.7} />
                  <h2 className="mt-3 text-base font-semibold">暂时取不到降水雷达</h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{error ?? '请稍后重试'}</p>
                  <button
                    type="button"
                    onClick={retry}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground"
                  >
                    <RefreshCw className="size-3.5" />
                    重新加载
                  </button>
                </div>
              </div>
            ) : null}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto overscroll-x-contain rounded-2xl border border-border/70 bg-card/60 px-3 py-2 text-[10px] text-muted-foreground sm:hidden">
            <span className="shrink-0">估测雨强 mm/h</span>
            {LEGEND_LABELS.map((label, index) => (
              <span key={label} className="flex shrink-0 items-center gap-1 text-foreground/80">
                <span
                  className="size-2 rounded-full"
                  style={{ backgroundColor: palette[index + 1] ?? palette[1] }}
                />
                {label}
              </span>
            ))}
          </div>

          {localMode && locate.analysis ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 overscroll-x-contain rounded-2xl border border-border/70 bg-card/60 px-3 py-2 text-[10px] text-muted-foreground sm:hidden">
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-0.5 w-4 rounded-full bg-primary" />
                实况轨迹
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-0 w-4 border-t-2 border-dashed border-chart-2" />
                外推轨迹 · 非实况
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block size-2 rounded-sm bg-chart-3/35" />
                不确定走廊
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
            <div className="rounded-2xl border border-border/75 bg-card/70 px-4 py-5 text-center text-xs text-muted-foreground">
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
            colorBlind={settings.colorBlind}
            analyzing={analyzing}
            timelineStatus={status}
            timelineError={error}
            partialError={partialError}
            onSelectCell={handlePanelSelectCell}
            onRetry={retry}
          />
        </div>
      </div>

      <div className="text-[11px] leading-relaxed text-muted-foreground">
        底图为高德公开栅格瓦片（WGS84 → GCJ-02 对齐），降水回波为 RainViewer 演示回退；雨团面积、跨度和雨强由雷达像素分类估测。一键追雨仅在你点击时读取一次位置并只保存在本页内存；过去轨迹来自实况帧匹配，未来 60 分钟为本地连续外推估计，不代表官方预报。
      </div>

      <DataSourceFooter />

      <CloudSettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        settings={settings}
        onChange={updateSettings}
      />
    </main>
  );
}