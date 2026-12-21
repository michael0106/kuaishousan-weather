import { useCallback, useEffect, useRef, useState } from 'react';
import {
  LOCAL_BAND_MIN_AREA_KM2,
  LOCAL_WEAK_MIN_AREA_KM2,
  LOCAL_ZOOM_TIERS,
  analyzeLocalFrameAtView,
  computeLocalRainAnalysis,
  fetchRainViewerMeta,
  getRadarViewport,
} from '@/lib/radar';
import type { ILocalRainAnalysis, IRainRadarMeta } from '@/types/radar';

export type LocatePhase =
  | 'idle'
  | 'locating'
  | 'analyzing'
  | 'ready'
  | 'empty'
  | 'picking'
  | 'permission-denied'
  | 'unavailable'
  | 'timeout'
  | 'insecure'
  | 'unsupported'
  | 'error';

export interface IUserPosition {
  lat: number;
  lng: number;
  accuracyM: number | null;
  source: 'gps' | 'manual';
  timestamp: number;
}

interface ILocateState {
  phase: LocatePhase;
  user: IUserPosition | null;
  analysis: ILocalRainAnalysis | null;
  errorMessage: string | null;
  progress: string;
  notice: string | null;
}

export interface IUseOneTapLocateResult extends ILocateState {
  active: boolean;
  pickingOnMap: boolean;
  startOneTap: () => void;
  startMapPick: () => void;
  pickManual: (lat: number, lng: number) => void;
  retry: () => void;
  clear: () => void;
}

const INITIAL_STATE: ILocateState = {
  phase: 'idle',
  user: null,
  analysis: null,
  errorMessage: null,
  progress: '',
  notice: null,
};

function cacheKeyFor(cycleKey: string, lat: number, lng: number): string {
  const roundedLat = (Math.round(lat * 20) / 20).toFixed(2);
  const roundedLng = (Math.round(lng * 20) / 20).toFixed(2);
  return `${cycleKey}:${roundedLat}:${roundedLng}`;
}

function geolocationErrorMessage(code: number): string {
  if (code === 1) return '你已拒绝定位权限。可在地图上点一下，把那里当作我的位置。';
  if (code === 2) return '暂时拿不到位置信息，请检查系统定位服务或网络后重试。';
  if (code === 3) return '10 秒内没有获取到位置，请重试或在地图上手动选点。';
  return '获取定位失败，请重试或在地图上手动选点。';
}

export function useOneTapLocate(options: {
  locationId: string;
  cycleKey: string;
  meta: IRainRadarMeta | null;
}): IUseOneTapLocateResult {
  const { locationId, cycleKey, meta } = options;
  const [state, setState] = useState<ILocateState>(INITIAL_STATE);
  const runIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const cacheRef = useRef<Map<string, ILocalRainAnalysis>>(new Map());
  const metaRef = useRef(meta);
  const locationIdRef = useRef(locationId);
  const cycleKeyRef = useRef(cycleKey);
  metaRef.current = meta;
  cycleKeyRef.current = cycleKey;

  const cancelRun = useCallback(() => {
    runIdRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    return runIdRef.current;
  }, []);

  useEffect(() => {
    return () => {
      runIdRef.current += 1;
      abortRef.current?.abort();
    };
  }, []);

  const clear = useCallback(() => {
    cancelRun();
    setState(INITIAL_STATE);
  }, [cancelRun]);

  useEffect(() => {
    if (locationIdRef.current === locationId) return;
    locationIdRef.current = locationId;
    cancelRun();
    setState(INITIAL_STATE);
  }, [locationId, cancelRun]);

  // Cache is scoped to the current 15-minute cycle; old-cycle entries are dropped.
  useEffect(() => {
    for (const key of Array.from(cacheRef.current.keys())) {
      if (!key.startsWith(`${cycleKey}:`)) cacheRef.current.delete(key);
    }
  }, [cycleKey]);

  const analyzeAt = useCallback(
    async (user: IUserPosition, runId: number, signal: AbortSignal) => {
      const currentCycle = cycleKeyRef.current;
      const isActive = () => runIdRef.current === runId && !signal.aborted;
      const key = cacheKeyFor(currentCycle, user.lat, user.lng);
      const cached = cacheRef.current.get(key);
      if (cached) {
        if (!isActive()) return;
        setState({
          phase: cached.band ? 'ready' : 'empty',
          user,
          analysis: cached,
          errorMessage: null,
          progress: '已读取本周期缓存',
          notice: null,
        });
        return;
      }
      setState({
        phase: 'analyzing',
        user,
        analysis: null,
        errorMessage: null,
        progress: '正在搜索你附近的雷达雨带…',
        notice: null,
      });

      try {
        const radarMeta = metaRef.current ?? (await fetchRainViewerMeta(signal));
        if (!isActive()) return;
        const pastFrames = [...radarMeta.frames].sort((a, b) => a.time - b.time).slice(-9);
        const latestIndex = pastFrames.length - 1;
        const latest = pastFrames[latestIndex];
        let tilesRequestedCurrent = 0;
        let chosenTier: 7 | 6 | 5 | null = null;
        let chosenBands = null as Awaited<ReturnType<typeof analyzeLocalFrameAtView>> | null;
        let weakOnly = false;
        let fallback: {
          tier: 7 | 6 | 5;
          bands: Awaited<ReturnType<typeof analyzeLocalFrameAtView>>;
          tiles: number;
        } | null = null;
        const tierErrors: string[] = [];

        for (const tier of LOCAL_ZOOM_TIERS) {
          if (!isActive()) return;
          setState((previous) => ({
            ...previous,
            phase: 'analyzing',
            progress: `正在搜索 ${tier} 级雷达视野（约 ${tier === 7 ? '600' : tier === 6 ? '1200' : '2400'} km）…`,
          }));
          const view = getRadarViewport({ latitude: user.lat, longitude: user.lng }, tier);
          try {
            const bands = await analyzeLocalFrameAtView(radarMeta, latest.path, latestIndex, view, signal);
            if (!isActive()) return;
            tilesRequestedCurrent += 4;
            const hasStandard = bands.some((band) => band.areaKm2 >= LOCAL_BAND_MIN_AREA_KM2);
            const hasWeak = bands.some((band) => band.areaKm2 >= LOCAL_WEAK_MIN_AREA_KM2);
            if (hasStandard) {
              chosenTier = tier;
              chosenBands = bands;
              break;
            }
            if (!fallback && hasWeak) {
              fallback = { tier, bands, tiles: tilesRequestedCurrent };
            }
          } catch (caught) {
            if (!isActive() || (caught instanceof DOMException && caught.name === 'AbortError')) return;
            tilesRequestedCurrent += 4;
            tierErrors.push(caught instanceof Error ? caught.message : '雷达瓦片加载失败');
          }
        }

        if (!chosenTier && fallback) {
          chosenTier = fallback.tier;
          chosenBands = fallback.bands;
          weakOnly = true;
        }

        if (!chosenTier || !chosenBands) {
          if (tierErrors.length >= LOCAL_ZOOM_TIERS.length) {
            setState((previous) => ({
              ...previous,
              phase: 'error',
              errorMessage: '雷达瓦片加载失败，请检查网络后重试。',
              progress: '',
            }));
            return;
          }
          const empty = computeLocalRainAnalysis({
            location: { latitude: user.lat, longitude: user.lng },
            frameBands: [{ time: latest.time, radarPath: latest.path, bands: [] }],
            zoomTier: 5,
            cycleKey: currentCycle,
            tilesRequestedCurrent,
            tilesRequestedHistory: 0,
          });
          cacheRef.current.set(key, empty);
          setState({
            phase: 'empty',
            user,
            analysis: empty,
            errorMessage: null,
            progress: '',
            notice: null,
          });
          return;
        }

        const view = getRadarViewport({ latitude: user.lat, longitude: user.lng }, chosenTier);
        const frameBands = [
          { time: latest.time, radarPath: latest.path, bands: chosenBands },
        ];
        let tilesRequestedHistory = 0;
        let historyFailures = 0;
        const historyFrames = pastFrames.slice(0, latestIndex);
        for (let i = historyFrames.length - 1; i >= 0; i -= 1) {
          if (!isActive()) return;
          const frame = historyFrames[i];
          const frameIndex = i;
          setState((previous) => ({
            ...previous,
            phase: 'analyzing',
            progress: `正在回看历史雷达帧，匹配过去轨迹（${historyFrames.length - i}/${historyFrames.length}）…`,
          }));
          try {
            const bands = await analyzeLocalFrameAtView(radarMeta, frame.path, frameIndex, view, signal);
            if (!isActive()) return;
            tilesRequestedHistory += 4;
            frameBands.push({ time: frame.time, radarPath: frame.path, bands });
          } catch (caught) {
            if (!isActive() || (caught instanceof DOMException && caught.name === 'AbortError')) return;
            tilesRequestedHistory += 4;
            historyFailures += 1;
          }
        }

        const analysis = computeLocalRainAnalysis({
          location: { latitude: user.lat, longitude: user.lng },
          frameBands,
          zoomTier: chosenTier,
          cycleKey: currentCycle,
          tilesRequestedCurrent,
          tilesRequestedHistory,
          weakOnly,
        });
        if (!isActive()) return;
        cacheRef.current.set(key, analysis);
        setState({
          phase: analysis.band ? 'ready' : 'empty',
          user,
          analysis,
          errorMessage: null,
          progress: '',
          notice: historyFailures > 0 ? `有 ${historyFailures} 帧历史雷达加载失败，轨迹按可用样本计算。` : null,
        });
      } catch (caught) {
        if (!isActive() || (caught instanceof DOMException && caught.name === 'AbortError')) return;
        setState((previous) => ({
          ...previous,
          phase: 'error',
          errorMessage: caught instanceof Error ? caught.message : '追踪最近雨带失败，请稍后重试。',
          progress: '',
        }));
      }
    },
    [],
  );

  const analyzeFrom = useCallback(
    (user: IUserPosition) => {
      const runId = cancelRun();
      const controller = new AbortController();
      abortRef.current = controller;
      void analyzeAt(user, runId, controller.signal);
    },
    [analyzeAt, cancelRun],
  );

  const startOneTap = useCallback(() => {
    const runId = cancelRun();
    abortRef.current = null;
    setState({
      phase: 'locating',
      user: null,
      analysis: null,
      errorMessage: null,
      progress: '正在获取你的位置…',
      notice: null,
    });

    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setState((previous) => ({
        ...previous,
        phase: 'unsupported',
        errorMessage: '当前浏览器不支持定位，可在地图上点一下选作你的位置。',
        progress: '',
      }));
      return;
    }
    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      setState((previous) => ({
        ...previous,
        phase: 'insecure',
        errorMessage: '需要 HTTPS 才能定位。可在地图上点一下，把那里当作你的位置。',
        progress: '',
      }));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (runIdRef.current !== runId) return;
        const user: IUserPosition = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracyM: Number.isFinite(position.coords.accuracy) ? position.coords.accuracy : null,
          source: 'gps',
          timestamp: Date.now(),
        };
        const controller = new AbortController();
        abortRef.current = controller;
        void analyzeAt(user, runId, controller.signal);
      },
      (error) => {
        if (runIdRef.current !== runId) return;
        const phase: LocatePhase = error.code === 1 ? 'permission-denied' : error.code === 3 ? 'timeout' : 'unavailable';
        setState({
          phase,
          user: null,
          analysis: null,
          errorMessage: geolocationErrorMessage(error.code),
          progress: '',
          notice: null,
        });
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 },
    );
  }, [analyzeAt, cancelRun]);

  const startMapPick = useCallback(() => {
    cancelRun();
    setState({
      phase: 'picking',
      user: null,
      analysis: null,
      errorMessage: null,
      progress: '请在地图上点一下，选作我的位置',
      notice: null,
    });
  }, [cancelRun]);

  const pickManual = useCallback(
    (lat: number, lng: number) => {
      const user: IUserPosition = {
        lat,
        lng,
        accuracyM: null,
        source: 'manual',
        timestamp: Date.now(),
      };
      analyzeFrom(user);
    },
    [analyzeFrom],
  );

  const retry = useCallback(() => {
    if (state.user) {
      analyzeFrom(state.user);
    } else {
      startOneTap();
    }
  }, [analyzeFrom, startOneTap, state.user]);

  return {
    ...state,
    active: state.phase !== 'idle',
    pickingOnMap: state.phase === 'picking',
    startOneTap,
    startMapPick,
    pickManual,
    retry,
    clear,
  };
}
