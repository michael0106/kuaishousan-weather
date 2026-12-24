import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { toast } from 'sonner';
import { buildWeatherSnapshot } from '@/api/snapshot';
import { getCycleInfo } from '@/lib/cycle';
import {
  readSavedLocation,
  readSnapshot,
  readTemperatureMode,
  saveLocation,
  saveTemperatureMode,
  writeSnapshot,
} from '@/lib/storage';
import { formatErrorMessage, isAbortError } from '@/lib/http';
import { DEFAULT_LOCATION } from '@/data/presets';
import { buildPrecipNowcast } from '@/lib/weather';
import type { ILocation } from '@/types/weather';
import type { IWeatherSnapshot, TemperatureMode } from '@/types/snapshot';
import { WeatherContext, type IWeatherContext } from './weather-context';

// Fixed toast id: manual refresh feedback replaces itself instead of stacking.
const MANUAL_TOAST_ID = 'weather-manual-refresh';
const SNAPSHOT_STORAGE_PREFIX = 'caiyun-weather:snapshot:';

interface IViewState {
  snapshot: IWeatherSnapshot | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
}

type ViewAction =
  | { type: 'SELECT_LOCATION'; snapshot: IWeatherSnapshot | null }
  | { type: 'CACHE_HIT'; snapshot: IWeatherSnapshot }
  | { type: 'FETCH_START'; foreground: boolean }
  | { type: 'FETCH_SUCCESS'; snapshot: IWeatherSnapshot }
  | { type: 'FETCH_ERROR'; message: string }
  | { type: 'FETCH_IDLE' };

function viewReducer(state: IViewState, action: ViewAction): IViewState {
  switch (action.type) {
    case 'SELECT_LOCATION':
      return {
        snapshot: action.snapshot,
        loading: !action.snapshot,
        refreshing: false,
        error: null,
      };
    case 'CACHE_HIT':
      if (state.snapshot === action.snapshot && !state.loading && !state.error) return state;
      return { snapshot: action.snapshot, loading: false, refreshing: state.refreshing, error: null };
    case 'FETCH_START':
      return {
        ...state,
        loading: action.foreground ? !state.snapshot : false,
        refreshing: true,
        error: null,
      };
    case 'FETCH_SUCCESS':
      return { snapshot: action.snapshot, loading: false, refreshing: false, error: null };
    case 'FETCH_ERROR':
      return { ...state, loading: false, refreshing: false, error: action.message };
    case 'FETCH_IDLE':
      return state.refreshing ? { ...state, refreshing: false } : state;
    default:
      return state;
  }
}

function readInitialState(location: ILocation) {
  const cycle = getCycleInfo();
  return { cycle, cached: readSnapshot(location.id, cycle.cycleKey) };
}

export default function WeatherProvider({ children }: { children: ReactNode }) {
  const [location, setLocationState] = useState<ILocation>(() => readSavedLocation() ?? DEFAULT_LOCATION);
  const [cycleState, setCycle] = useState(() => getCycleInfo());
  const [tempMode, setTempModeState] = useState<TemperatureMode>(() => readTemperatureMode());
  const [reloadTick, setReloadTick] = useState(0);
  const [view, dispatch] = useReducer(viewReducer, location, (initialLocation) => {
    const initial = readInitialState(initialLocation);
    return {
      snapshot: initial.cached,
      loading: !initial.cached,
      refreshing: false,
      error: null,
    };
  });

  const locationRef = useRef(location);
  const snapshotRef = useRef(view.snapshot);
  const errorRef = useRef(view.error);
  const inflightRef = useRef<{ controller: AbortController; locationId: string } | null>(null);
  const seqRef = useRef(0);
  // At most one automatic attempt per (location, cycleKey): prevents refetch loops on resume.
  const autoAttemptRef = useRef(view.snapshot ? `${location.id}:${view.snapshot.cycleKey}` : '');

  useEffect(() => {
    snapshotRef.current = view.snapshot;
  }, [view.snapshot]);

  useEffect(() => {
    errorRef.current = view.error;
  }, [view.error]);

  useEffect(() => {
    return () => {
      inflightRef.current?.controller.abort();
      inflightRef.current = null;
    };
  }, []);

  // Single-flight fetch: automatic modes never emit toasts; only explicit manual refresh does.
  const startFetch = useCallback(
    async (targetLocation: ILocation, mode: 'initial' | 'background' | 'manual'): Promise<void> => {
      if (inflightRef.current) return;
      const controller = new AbortController();
      inflightRef.current = { controller, locationId: targetLocation.id };
      const seq = ++seqRef.current;
      dispatch({ type: 'FETCH_START', foreground: mode === 'initial' });
      try {
        const next = await buildWeatherSnapshot(targetLocation, controller.signal, {
          priority: mode === 'background' ? 'low' : 'auto',
        });
        if (controller.signal.aborted || seq !== seqRef.current) return;
        if (locationRef.current.id !== targetLocation.id) return;
        writeSnapshot(next);
        dispatch({ type: 'FETCH_SUCCESS', snapshot: next });
        if (mode === 'manual') {
          toast.success('已更新到最新天气快照', { id: MANUAL_TOAST_ID, duration: 2200 });
        }
      } catch (caught) {
        if (controller.signal.aborted || seq !== seqRef.current || isAbortError(caught)) return;
        if (locationRef.current.id !== targetLocation.id) return;
        const message = formatErrorMessage(caught);
        dispatch({ type: 'FETCH_ERROR', message });
        if (mode === 'manual') {
          toast.error(message, { id: MANUAL_TOAST_ID, duration: 3200 });
        }
      } finally {
        if (inflightRef.current?.controller === controller) {
          inflightRef.current = null;
          dispatch({ type: 'FETCH_IDLE' });
        }
      }
    },
    [],
  );

  // Silent sync for cycle rollover, returning to foreground, and reconnecting to the network.
  // Paused while document.hidden so Sonner never queues notifications behind a hidden page.
  const runAutoSync = useCallback(
    (mode: 'initial' | 'cycle' | 'resume' | 'online') => {
      if (typeof document !== 'undefined' && document.hidden) return;
      const loc = locationRef.current;
      const nowCycle = getCycleInfo();
      setCycle((prev) => (prev.cycleKey === nowCycle.cycleKey ? prev : nowCycle));

      const current = snapshotRef.current;
      if (current && current.location.id === loc.id && current.cycleKey === nowCycle.cycleKey && !errorRef.current) {
        return;
      }

      const cachedSnapshot = readSnapshot(loc.id, nowCycle.cycleKey);
      if (cachedSnapshot) {
        autoAttemptRef.current = `${loc.id}:${nowCycle.cycleKey}`;
        if (snapshotRef.current !== cachedSnapshot) {
          dispatch({ type: 'CACHE_HIT', snapshot: cachedSnapshot });
        }
        return;
      }

      const attemptKey = `${loc.id}:${nowCycle.cycleKey}`;
      if (mode !== 'online' && autoAttemptRef.current === attemptKey) return;
      autoAttemptRef.current = attemptKey;
      const hasLocationSnapshot = snapshotRef.current?.location.id === loc.id;
      void startFetch(loc, mode === 'initial' && !hasLocationSnapshot ? 'initial' : 'background');
    },
    [startFetch],
  );

  // Initial / city-change / explicit retry load. Cache-first; zero toasts.
  useEffect(() => {
    locationRef.current = location;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      runAutoSync('initial');
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [location, reloadTick, runAutoSync]);

  // Cycle rollover while page stays visible.
  useEffect(() => {
    const timer = window.setTimeout(() => runAutoSync('cycle'), 0);
    return () => window.clearTimeout(timer);
  }, [cycleState.cycleKey, runAutoSync]);

  // Boundary timer + visibility / bfcache / network / cross-tab cache lifecycle.
  useEffect(() => {
    let boundaryTimer = 0;
    let eventTimer = 0;

    const scheduleBoundary = () => {
      window.clearTimeout(boundaryTimer);
      const delay = Math.max(1000, getCycleInfo().nextRefreshAt - Date.now() + 300);
      boundaryTimer = window.setTimeout(() => {
        if (document.hidden) return;
        scheduleBoundary();
        runAutoSync('cycle');
      }, delay);
    };

    const onVisibilityChange = () => {
      window.clearTimeout(boundaryTimer);
      if (document.visibilityState !== 'visible') return;
      window.clearTimeout(eventTimer);
      eventTimer = window.setTimeout(() => {
        scheduleBoundary();
        runAutoSync('resume');
      }, 0);
    };

    const onOnline = () => {
      if (document.visibilityState !== 'visible') return;
      window.clearTimeout(eventTimer);
      eventTimer = window.setTimeout(() => runAutoSync('online'), 0);
    };

    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) onVisibilityChange();
    };

    const onStorage = (event: StorageEvent) => {
      const loc = locationRef.current;
      if (!event.key || !event.key.startsWith(`${SNAPSHOT_STORAGE_PREFIX}${loc.id}:`)) return;
      const nowCycle = getCycleInfo();
      const cachedSnapshot = readSnapshot(loc.id, nowCycle.cycleKey);
      if (cachedSnapshot) {
        autoAttemptRef.current = `${loc.id}:${nowCycle.cycleKey}`;
        dispatch({ type: 'CACHE_HIT', snapshot: cachedSnapshot });
      }
    };

    if (!document.hidden) scheduleBoundary();
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('online', onOnline);
    window.addEventListener('pageshow', onPageShow);
    window.addEventListener('storage', onStorage);
    return () => {
      window.clearTimeout(boundaryTimer);
      window.clearTimeout(eventTimer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('pageshow', onPageShow);
      window.removeEventListener('storage', onStorage);
    };
  }, [runAutoSync]);

  const selectLocation = useCallback(
    (next: ILocation) => {
      const sameCity = locationRef.current.id === next.id;
      locationRef.current = next;
      if (inflightRef.current) {
        inflightRef.current.controller.abort();
        inflightRef.current = null;
      }
      autoAttemptRef.current = '';
      saveLocation(next);
      const nowCycle = getCycleInfo();
      const cachedSnapshot = readSnapshot(next.id, nowCycle.cycleKey);
      setCycle((prev) => (prev.cycleKey === nowCycle.cycleKey ? prev : nowCycle));
      if (!sameCity) {
        dispatch({ type: 'SELECT_LOCATION', snapshot: cachedSnapshot });
      }
      setLocationState(next);
    },
    [],
  );

  const refresh = useCallback(() => {
    const loc = locationRef.current;
    if (inflightRef.current) return;
    const nowCycle = getCycleInfo();
    setCycle((prev) => (prev.cycleKey === nowCycle.cycleKey ? prev : nowCycle));
    const current = snapshotRef.current;
    if (
      current &&
      current.location.id === loc.id &&
      current.cycleKey === nowCycle.cycleKey &&
      !errorRef.current
    ) {
      toast.success('当前 15 分钟周期数据已是最新', { id: MANUAL_TOAST_ID, duration: 2200 });
      return;
    }
    autoAttemptRef.current = `${loc.id}:${nowCycle.cycleKey}`;
    void startFetch(loc, 'manual');
  }, [startFetch]);

  const retry = useCallback(() => {
    if (inflightRef.current) {
      inflightRef.current.controller.abort();
      inflightRef.current = null;
    }
    autoAttemptRef.current = '';
    setReloadTick((value) => value + 1);
  }, []);

  const setTempMode = useCallback((mode: TemperatureMode) => {
    saveTemperatureMode(mode);
    setTempModeState(mode);
  }, []);

  const toggleTempMode = useCallback(() => {
    setTempModeState((prev) => {
      const next: TemperatureMode = prev === 'average' ? 'feels' : 'average';
      saveTemperatureMode(next);
      return next;
    });
  }, []);

  const snapshot = view.snapshot;
  const derived = useMemo(() => {
    const forecast = snapshot?.forecast ?? null;
    const hourly = snapshot?.hourly ?? [];
    const daily = snapshot?.daily ?? [];
    return {
      forecast,
      air: snapshot?.air ?? null,
      nowcast: forecast ? buildPrecipNowcast(forecast) : null,
      hourly,
      daily,
      currentHourly: hourly[0] ?? null,
      sources: snapshot?.sources ?? [],
      alerts: snapshot?.alerts ?? [],
      models: snapshot?.models ?? [],
      consensus: snapshot?.consensus ?? [],
      aiBrief: snapshot?.aiBrief ?? null,
    };
  }, [snapshot]);

  const value = useMemo<IWeatherContext>(
    () => ({
      location,
      selectLocation,
      refresh,
      retry,
      loading: view.loading,
      refreshing: view.refreshing,
      error: view.error,
      forecast: derived.forecast,
      air: derived.air,
      nowcast: derived.nowcast,
      hourly: derived.hourly,
      daily: derived.daily,
      currentHourly: derived.currentHourly,
      snapshot,
      cycle: cycleState,
      sources: derived.sources,
      alerts: derived.alerts,
      models: derived.models,
      consensus: derived.consensus,
      aiBrief: derived.aiBrief,
      primarySource: snapshot?.primarySource ?? null,
      primaryLabel: snapshot?.primaryLabel ?? '—',
      tempMode,
      setTempMode,
      toggleTempMode,
    }),
    [
      location,
      selectLocation,
      refresh,
      retry,
      view.loading,
      view.refreshing,
      view.error,
      derived,
      snapshot,
      cycleState,
      tempMode,
      setTempMode,
      toggleTempMode,
    ],
  );

  return <WeatherContext.Provider value={value}>{children}</WeatherContext.Provider>;
}
