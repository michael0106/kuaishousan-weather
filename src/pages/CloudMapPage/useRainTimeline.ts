import { useCallback, useEffect, useRef, useState } from 'react';
import { readRainFrames, writeRainFrames } from '@/lib/storage';
import {
  RADAR_PAST_SLOTS,
  applyMotionAndExtrapolation,
  buildRainTimeline,
  computeRainFrameCells,
  fetchRainViewerMeta,
} from '@/lib/radar';
import type { IRainFrame, IRainRadarMeta } from '@/types/radar';
import type { ILocation } from '@/types/weather';

const DEFAULT_HOST = 'https://tilecache.rainviewer.com';

export type RainTimelineStatus = 'loading' | 'ready' | 'error';

export interface IUseRainTimelineResult {
  meta: IRainRadarMeta | null;
  frames: IRainFrame[];
  status: RainTimelineStatus;
  error: string | null;
  partialError: string | null;
  analyzing: boolean;
  retry: () => void;
}

function fallbackMetaFromFrames(frames: IRainFrame[]): IRainRadarMeta {
  const byTime = new Map<number, string>();
  for (const frame of frames) {
    if (frame.kind === 'observed' && frame.radarTime && frame.radarPath) {
      byTime.set(Math.floor(frame.radarTime / 1000), frame.radarPath);
    }
  }
  return {
    host: DEFAULT_HOST,
    frames: Array.from(byTime.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([time, path]) => ({ time, path })),
  };
}

export function useRainTimeline(location: ILocation, cycleKey: string): IUseRainTimelineResult {
  const [meta, setMeta] = useState<IRainRadarMeta | null>(null);
  const [frames, setFrames] = useState<IRainFrame[]>([]);
  const [status, setStatus] = useState<RainTimelineStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [partialError, setPartialError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const skipCacheRef = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const skipCache = skipCacheRef.current;
    skipCacheRef.current = false;

    async function load() {
      await Promise.resolve();
      if (!active) return;
      setError(null);
      setPartialError(null);
      setStatus('loading');

      const cached = skipCache ? null : readRainFrames(location.id, cycleKey);
      if (cached && cached.length > 0) {
        setFrames(cached);
        setMeta(fallbackMetaFromFrames(cached));
        setStatus('ready');
        return;
      }

      setFrames([]);
      setMeta(null);
      try {
        const radarMeta = await fetchRainViewerMeta(controller.signal);
        if (!active) return;
        const plan = buildRainTimeline(radarMeta);
        setMeta(radarMeta);
        setFrames(plan);

        const latestObservedIndex = RADAR_PAST_SLOTS - 1;
        const latestPlan = plan[latestObservedIndex];
        const working = plan.slice();
        let latestError: string | null = null;

        try {
          const cells = await computeRainFrameCells(radarMeta, latestPlan, location, controller.signal);
          if (!active) return;
          working[latestObservedIndex] = { ...latestPlan, cells, status: 'ready' };
          setFrames([...working]);
        } catch (caught) {
          if (controller.signal.aborted || !active) return;
          latestError = caught instanceof Error ? caught.message : '当前实况帧分析失败';
          working[latestObservedIndex] = { ...latestPlan, status: 'error', error: latestError };
          setFrames([...working]);
        }

        const otherObserved = plan.filter((frame) => frame.kind === 'observed' && frame.index !== latestObservedIndex);
        const computed = await Promise.all(
          otherObserved.map(async (frame) => {
            try {
              const cells = await computeRainFrameCells(radarMeta, frame, location, controller.signal);
              return { ...frame, cells, status: 'ready' as const };
            } catch (caught) {
              if (controller.signal.aborted) throw caught;
              return {
                ...frame,
                status: 'error' as const,
                error: caught instanceof Error ? caught.message : '雷达帧分析失败',
              };
            }
          }),
        );
        if (!active || controller.signal.aborted) return;
        for (const frame of computed) working[frame.index] = frame;

        const observedReady = working.filter((frame) => frame.kind === 'observed' && frame.status === 'ready');
        if (observedReady.length === 0) {
          setFrames(working);
          setStatus('error');
          setError(latestError ?? '当前区域的雷达帧都无法加载，请稍后重试');
          return;
        }

        let finalFrames = applyMotionAndExtrapolation(working);
        if (working[latestObservedIndex].status !== 'ready') {
          finalFrames = finalFrames.map((frame) =>
            frame.kind === 'extrapolated'
              ? { ...frame, status: 'error' as const, error: '缺少最新实况基准，无法外推' }
              : frame,
          );
        } else {
          finalFrames = finalFrames.map((frame) =>
            frame.kind === 'extrapolated' && frame.status === 'loading'
              ? { ...frame, status: 'ready' as const }
              : frame,
          );
        }

        setFrames(finalFrames);
        setStatus('ready');
        setPartialError(latestError);
        writeRainFrames(location.id, cycleKey, finalFrames);
      } catch (caught) {
        if (!active || controller.signal.aborted) return;
        setFrames([]);
        setStatus('error');
        setError(caught instanceof Error ? caught.message : '降水雷达加载失败');
      }
    }

    void load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [location, cycleKey, reloadTick]);

  const retry = useCallback(() => {
    skipCacheRef.current = true;
    setReloadTick((tick) => tick + 1);
  }, []);

  return {
    meta,
    frames,
    status,
    error,
    partialError,
    analyzing: frames.some((frame) => frame.status === 'loading'),
    retry,
  };
}