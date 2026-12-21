import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { buildWeatherSnapshot } from '@/api/snapshot';
import { WeatherContext, type IWeatherContext } from '@/context/weather-context';
import { DEFAULT_LOCATION } from '@/data/presets';
import { getCycleInfo } from '@/lib/cycle';
import {
  readSavedLocation,
  readSnapshot,
  readTemperatureMode,
  saveLocation,
  saveTemperatureMode,
  writeSnapshot,
} from '@/lib/storage';
import { buildPrecipNowcast } from '@/lib/weather';
import type { ILocation } from '@/types/weather';
import type { IWeatherSnapshot, TemperatureMode } from '@/types/snapshot';

interface WeatherProviderProps {
  children: ReactNode;
}

function initialCycle() {
  return getCycleInfo();
}

export default function WeatherProvider({ children }: WeatherProviderProps) {
  const [location, setLocationState] = useState<ILocation>(() => readSavedLocation() ?? DEFAULT_LOCATION);
  const [clock, setClock] = useState(() => Date.now());
  const [snapshot, setSnapshot] = useState<IWeatherSnapshot | null>(() => {
    const cycle = initialCycle();
    const saved = readSavedLocation() ?? DEFAULT_LOCATION;
    return readSnapshot(saved.id, cycle.cycleKey);
  });
  const [loading, setLoading] = useState(() => {
    const cycle = initialCycle();
    const saved = readSavedLocation() ?? DEFAULT_LOCATION;
    return !readSnapshot(saved.id, cycle.cycleKey);
  });
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [tempMode, setTempModeState] = useState<TemperatureMode>(() => readTemperatureMode());
  const refreshingRef = useRef(false);

  const cycle = useMemo(() => getCycleInfo(clock), [clock]);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 10000);
    return () => window.clearInterval(timer);
  }, []);

  // Load weather for the selected location. A same-cycle cache hit renders instantly without a request.
  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function load() {
      await Promise.resolve();
      if (!active) return;
      const currentCycle = getCycleInfo();
      const cached = readSnapshot(location.id, currentCycle.cycleKey);
      if (cached) {
        setSnapshot(cached);
        setError(null);
        setLoading(false);
        return;
      }
      setError(null);
      setLoading(true);
      try {
        const next = await buildWeatherSnapshot(location, controller.signal);
        if (!active) return;
        writeSnapshot(next);
        setSnapshot(next);
        setError(null);
      } catch (caught: unknown) {
        if (!active || controller.signal.aborted) return;
        setError(caught instanceof Error ? caught.message : '天气数据获取失败，请检查网络后重试');
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [location, reloadTick]);

  // Roll over to a fresh 15-minute snapshot in the background, keeping the previous snapshot visible if it fails.
  useEffect(() => {
    if (!snapshot || snapshot.location.id !== location.id) return;
    if (snapshot.cycleKey === cycle.cycleKey || refreshingRef.current) return;
    const controller = new AbortController();
    let active = true;
    refreshingRef.current = true;
    setRefreshing(true);
    buildWeatherSnapshot(location, controller.signal)
      .then((next) => {
        if (!active) return;
        writeSnapshot(next);
        setSnapshot(next);
        setError(null);
        toast.success('已更新到最新 15 分钟快照');
      })
      .catch((caught: unknown) => {
        if (!active || controller.signal.aborted) return;
        toast.error(`新周期更新失败，继续显示上一周期快照：${caught instanceof Error ? caught.message : '网络异常'}`);
      })
      .finally(() => {
        if (!active) return;
        refreshingRef.current = false;
        setRefreshing(false);
      });
    return () => {
      active = false;
      controller.abort();
      refreshingRef.current = false;
      setRefreshing(false);
    };
  }, [cycle.cycleKey, snapshot, location]);

  const selectLocation = useCallback(
    (next: ILocation) => {
      if (next.id === location.id) return;
      saveLocation(next);
      const currentCycle = getCycleInfo();
      const cached = readSnapshot(next.id, currentCycle.cycleKey);
      setSnapshot(cached);
      setLoading(!cached);
      setError(null);
      setLocationState(next);
    },
    [location.id],
  );

  const retry = useCallback(() => {
    setError(null);
    setLoading(true);
    setReloadTick((tick) => tick + 1);
  }, []);

  const refresh = useCallback(async () => {
    const nowCycle = getCycleInfo();
    setClock(Date.now());
    const currentSnapshot = snapshot;
    if (
      currentSnapshot &&
      currentSnapshot.location.id === location.id &&
      currentSnapshot.cycleKey === nowCycle.cycleKey &&
      !error
    ) {
      toast.success('当前 15 分钟周期数据已是最新');
      return;
    }
    if (refreshingRef.current) return;
    refreshingRef.current = true;
    setRefreshing(true);
    try {
      const next = await buildWeatherSnapshot(location);
      writeSnapshot(next);
      setSnapshot(next);
      setError(null);
      setClock(Date.now());
      toast.success('已更新到最新 15 分钟快照');
    } catch (caught: unknown) {
      const message = caught instanceof Error ? caught.message : '刷新失败，请稍后再试';
      setError(message);
      toast.error(message);
    } finally {
      refreshingRef.current = false;
      setRefreshing(false);
    }
  }, [error, location, snapshot]);

  const setTempMode = useCallback((mode: TemperatureMode) => {
    setTempModeState(mode);
    saveTemperatureMode(mode);
  }, []);

  const toggleTempMode = useCallback(() => {
    setTempModeState((previous) => {
      const next: TemperatureMode = previous === 'average' ? 'feels' : 'average';
      saveTemperatureMode(next);
      return next;
    });
  }, []);

  const forecast = snapshot?.forecast ?? null;
  const nowcast = forecast ? buildPrecipNowcast(forecast) : null;
  const hourly = snapshot?.hourly ?? [];
  const daily = snapshot?.daily ?? [];
  const currentHourly = hourly[0] ?? null;

  const value: IWeatherContext = {
    location,
    selectLocation,
    refresh: () => {
      void refresh();
    },
    retry,
    loading,
    refreshing,
    error,
    forecast,
    air: snapshot?.air ?? null,
    nowcast,
    hourly,
    daily,
    currentHourly,
    snapshot,
    cycle,
    sources: snapshot?.sources ?? [],
    alerts: snapshot?.alerts ?? [],
    models: snapshot?.models ?? [],
    consensus: snapshot?.consensus ?? [],
    aiBrief: snapshot?.aiBrief ?? null,
    primarySource: snapshot?.primarySource ?? null,
    primaryLabel: snapshot?.primaryLabel ?? '—',
    tempMode,
    setTempMode,
    toggleTempMode,
  };

  return <WeatherContext.Provider value={value}>{children}</WeatherContext.Provider>;
}