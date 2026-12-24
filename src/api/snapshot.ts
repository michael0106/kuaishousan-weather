import { fetchQWeatherOverlay, isQWeatherConfigured, qweatherUnconfiguredStatus } from '@/api/qweather';
import { fetchModelSeries, fetchWeatherBundle } from '@/api/weather';
import { buildAiBrief, buildConsensus } from '@/lib/consensus';
import { getCycleInfo } from '@/lib/cycle';
import { buildDailyPoints, buildHourlyPoints, parseCityTime } from '@/lib/weather';
import type { ISourceStatus, IWeatherSnapshot, IAlertItem } from '@/types/snapshot';
import type { IAirQuality, IForecastResponse, ILocation } from '@/types/weather';
import type { IModelSeries } from '@/types/snapshot';

function modelStatus(id: IModelSeries['id'], name: string, models: IModelSeries[], error: string | null): ISourceStatus {
  const found = models.some((model) => model.id === id);
  const isCore = id !== 'aifs';
  return {
    id,
    name,
    role: isCore ? '独立模式 · 等权计入共识' : 'AI 模式对照 · 不参与共识计票',
    state: found ? 'ok' : 'error',
    updatedAt: found ? Date.now() : undefined,
    note: found ? undefined : error ?? '本次快照未返回该模式数据',
  };
}

export interface IBuildSnapshotOptions {
  priority?: RequestPriority;
}

export async function buildWeatherSnapshot(
  location: ILocation,
  signal?: AbortSignal,
  options: IBuildSnapshotOptions = {},
): Promise<IWeatherSnapshot> {
  const priority = options.priority ?? 'auto';
  const modelsPromise = fetchModelSeries(location, signal, priority)
    .then((models) => ({ models, error: null as string | null }))
    .catch((error: unknown) => {
      if (signal?.aborted) throw error;
      return { models: [] as IModelSeries[], error: error instanceof Error ? error.message : '独立模式请求失败' };
    });

  const bundle = await fetchWeatherBundle(location, signal, priority);
  let forecast: IForecastResponse = bundle.forecast;
  let air: IAirQuality | null = bundle.air;
  let alerts: IAlertItem[] = [];
  let primarySource: IWeatherSnapshot['primarySource'] = 'open-meteo';
  let primaryLabel = 'Open-Meteo 综合预报 · 和风天气兼容模式';
  let qweatherStatus: ISourceStatus = qweatherUnconfiguredStatus();

  if (isQWeatherConfigured()) {
    try {
      const overlay = await fetchQWeatherOverlay(location, forecast, signal, priority);
      forecast = overlay.forecast;
      alerts = overlay.alerts;
      if (overlay.air) air = overlay.air;
      primarySource = 'qweather';
      primaryLabel = '和风天气实况 / 预警 + Open-Meteo 时序基线';
      qweatherStatus = overlay.status;
    } catch (error) {
      if (signal?.aborted) throw error;
      qweatherStatus = {
        id: 'qweather',
        name: '和风天气',
        role: '主业务源 · 实况 / 官方预警 / 空气质量',
        state: 'error',
        note: `和风天气暂不可用，已回退到 Open-Meteo：${error instanceof Error ? error.message : '请求失败'}`,
      };
    }
  }

  const { models, error: modelError } = await modelsPromise;
  signal?.throwIfAborted();

  const hourly = buildHourlyPoints(forecast, 168);
  const daily = buildDailyPoints(forecast);
  const consensus = buildConsensus(models, hourly);
  const aiBrief = buildAiBrief({ forecast, hourly, daily, models, consensus, alerts, air });
  const currentEpoch = parseCityTime(forecast.current.time, forecast.utc_offset_seconds);

  const sources: ISourceStatus[] = [
    qweatherStatus,
    {
      id: 'open-meteo',
      name: 'Open-Meteo',
      role: primarySource === 'open-meteo' ? '主业务源（兼容模式）· 逐时 / 7 天 / 分钟降水 / 空气质量' : '时序基线 · 逐时 / 7 天 / 分钟降水',
      state: primarySource === 'open-meteo' ? 'ok' : 'fallback',
      updatedAt: currentEpoch,
      note:
        primarySource === 'open-meteo'
          ? '未接入和风天气 Key 时的 PRD 允许降级；公开预警接口暂不可用。'
          : '和风天气已接管实况、预警与空气质量，逐时 / 7 天曲线继续使用本基线。',
    },
    modelStatus('ecmwf', 'ECMWF IFS', models, modelError),
    modelStatus('gfs', 'NOAA GFS', models, modelError),
    modelStatus('icon', 'DWD ICON', models, modelError),
    modelStatus('aifs', 'ECMWF AIFS', models, modelError),
    {
      id: 'amap',
      name: '高德地图',
      role: '地图底图 · GCJ-02 栅格瓦片',
      state: 'fallback',
      note: '未配置高德 JS API Key，底图使用高德公开栅格瓦片并做 WGS84 → GCJ-02 对齐。',
    },
  ];

  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }
  // Resolve the cycle after network responses arrive so a fetch straddling a 15-minute
  // boundary lands in the current cycle instead of triggering an immediate refetch.
  const cycle = getCycleInfo();

  return {
    version: 1,
    cycleKey: cycle.cycleKey,
    cycleStart: cycle.cycleStart,
    nextRefreshAt: cycle.nextRefreshAt,
    generatedAt: Date.now(),
    location,
    forecast,
    hourly,
    daily,
    air,
    primarySource,
    primaryLabel,
    sources,
    alerts,
    models,
    consensus,
    aiBrief,
    timezone: forecast.timezone,
    utcOffsetSeconds: forecast.utc_offset_seconds,
  };
}