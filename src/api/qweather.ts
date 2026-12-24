import { fetchJsonWithDeadline } from '@/lib/http';
import type { IAlertItem, ISourceStatus } from '@/types/snapshot';
import type { IAirQuality, IForecastResponse, ILocation } from '@/types/weather';

const DEFAULT_HOST = 'https://devapi.qweather.com';

export function isQWeatherConfigured(): boolean {
  return Boolean((import.meta.env.VITE_QWEATHER_KEY ?? '').trim());
}

function apiHost(): string {
  return ((import.meta.env.VITE_QWEATHER_API_HOST ?? '').trim() || DEFAULT_HOST).replace(/\/$/, '');
}

function apiKey(): string {
  return (import.meta.env.VITE_QWEATHER_KEY ?? '').trim();
}

function num(value: unknown, fallback = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function weatherCodeFromText(text: string): number {
  const value = text ?? '';
  if (/雷/.test(value)) return 95;
  if (/冰雹/.test(value)) return 96;
  if (/大雪|暴雪/.test(value)) return 75;
  if (/中雪/.test(value)) return 73;
  if (/小雪|阵雪/.test(value)) return 71;
  if (/冻雨/.test(value)) return 66;
  if (/大雨|暴雨/.test(value)) return 65;
  if (/中雨/.test(value)) return 63;
  if (/阵雨|小雨|毛毛雨|细雨/.test(value)) return 61;
  if (/雾|霾|沙尘/.test(value)) return 45;
  if (/阴/.test(value)) return 3;
  if (/晴间多云|多云|少云/.test(value)) return 2;
  if (/晴/.test(value)) return 0;
  return 2;
}

function localIsoFromEpoch(epoch: number, offsetSeconds: number): string {
  return new Date(epoch + offsetSeconds * 1000).toISOString().slice(0, 16);
}

function parseTime(value: unknown): number | undefined {
  if (typeof value !== 'string' || !value) return undefined;
  const epoch = Date.parse(value);
  return Number.isFinite(epoch) ? epoch : undefined;
}

interface IQWeatherNowResponse {
  code?: string;
  now?: {
    obsTime?: string;
    temp?: string;
    feelsLike?: string;
    icon?: string;
    text?: string;
    wind360?: string;
    windDir?: string;
    windSpeed?: string;
    humidity?: string;
    precip?: string;
    pressure?: string;
    vis?: string;
    cloud?: string;
    dew?: string;
  };
}

interface IQWeatherWarningResponse {
  code?: string;
  warning?: Array<{
    id?: string;
    title?: string;
    sender?: string;
    pubTime?: string;
    startTime?: string;
    endTime?: string;
    status?: string;
    level?: string;
    severity?: string;
    type?: string;
    typeName?: string;
    text?: string;
  }>;
}

interface IQWeatherAirResponse {
  code?: string;
  now?: {
    pubTime?: string;
    aqi?: string;
    pm2p5?: string;
    pm10?: string;
  };
}

async function qweatherGet<T>(
  path: string,
  lat: number,
  lon: number,
  signal?: AbortSignal,
  priority: RequestPriority = 'auto',
): Promise<T> {
  const url = new URL(`${apiHost()}${path}`);
  url.searchParams.set('location', `${lon.toFixed(2)},${lat.toFixed(2)}`);
  url.searchParams.set('key', apiKey());
  url.searchParams.set('lang', 'zh');
  const data = await fetchJsonWithDeadline<T & { code?: string }>(url, {
    signal,
    timeoutMs: 8000,
    priority,
  });
  if (data.code && data.code !== '200') {
    throw new Error(`和风天气返回错误码 ${data.code}`);
  }
  return data;
}

export interface IQWeatherOverlayResult {
  forecast: IForecastResponse;
  alerts: IAlertItem[];
  air: IAirQuality | null;
  updatedAt?: number;
  status: ISourceStatus;
}

export async function fetchQWeatherOverlay(
  location: ILocation,
  baseForecast: IForecastResponse,
  signal?: AbortSignal,
  priority: RequestPriority = 'auto',
): Promise<IQWeatherOverlayResult> {
  if (!isQWeatherConfigured()) {
    throw new Error('未配置和风天气 Key');
  }
  const offset = baseForecast.utc_offset_seconds;
  const [nowRes, warningRes, airRes] = await Promise.all([
    qweatherGet<IQWeatherNowResponse>('/v7/weather/now', location.latitude, location.longitude, signal, priority),
    qweatherGet<IQWeatherWarningResponse>('/v7/warning/now', location.latitude, location.longitude, signal, priority).catch((error: unknown) => {
      if (signal?.aborted) throw error;
      return null;
    }),
    qweatherGet<IQWeatherAirResponse>('/v7/air/now', location.latitude, location.longitude, signal, priority).catch((error: unknown) => {
      if (signal?.aborted) throw error;
      return null;
    }),
  ]);

  const now = nowRes.now;
  if (!now) throw new Error('和风天气实况为空');

  const obsEpoch = parseTime(now.obsTime) ?? Date.parse(`${baseForecast.current.time}:00Z`) - offset * 1000;
  const iconCode = String(now.icon ?? '').trim();
  // QWeather icon codes: 15x / 35x / 45x are night variants; 1xx / 3xx / 4xx are daytime; 5xx/9xx are day-neutral.
  const isDay = /^(15|35|45)/.test(iconCode)
    ? false
    : /^[134]/.test(iconCode)
      ? true
      : Boolean(baseForecast.current.is_day);
  const weatherCode = weatherCodeFromText(now.text ?? '');
  const forecast: IForecastResponse = {
    ...baseForecast,
    current: {
      ...baseForecast.current,
      time: localIsoFromEpoch(obsEpoch, offset),
      temperature_2m: num(now.temp, baseForecast.current.temperature_2m),
      relative_humidity_2m: num(now.humidity, baseForecast.current.relative_humidity_2m),
      apparent_temperature: num(now.feelsLike, baseForecast.current.apparent_temperature),
      is_day: isDay ? 1 : 0,
      precipitation: num(now.precip, baseForecast.current.precipitation),
      weather_code: weatherCode,
      cloud_cover: num(now.cloud, baseForecast.current.cloud_cover),
      pressure_msl: num(now.pressure, baseForecast.current.pressure_msl),
      wind_speed_10m: num(now.windSpeed, baseForecast.current.wind_speed_10m),
      wind_direction_10m: num(now.wind360, baseForecast.current.wind_direction_10m),
      wind_gusts_10m: Math.max(num(now.windSpeed, 0), baseForecast.current.wind_gusts_10m),
    },
  };

  const alerts: IAlertItem[] = (warningRes?.warning ?? [])
    .filter((item) => item && item.status !== 'cancel' && item.status !== '解除')
    .map((item, index) => ({
      id: item.id || `qweather-alert-${index}`,
      title: item.title || `${item.typeName ?? '气象'}预警`,
      level: item.level || item.severity || '预警',
      type: item.typeName || item.type || '气象预警',
      sender: item.sender,
      publishedAt: parseTime(item.pubTime),
      startsAt: parseTime(item.startTime),
      endsAt: parseTime(item.endTime),
      description: item.text || item.title || '',
      official: true,
      source: '和风天气官方预警',
    }));

  let air: IAirQuality | null = null;
  if (airRes?.now) {
    const aqi = num(airRes.now.aqi, NaN);
    const pm25 = num(airRes.now.pm2p5, NaN);
    const pm10 = num(airRes.now.pm10, NaN);
    if (Number.isFinite(aqi) && Number.isFinite(pm25) && Number.isFinite(pm10)) {
      air = {
        time: airRes.now.pubTime ? localIsoFromEpoch(Date.parse(airRes.now.pubTime) || obsEpoch, offset) : forecast.current.time,
        pm2_5: pm25,
        pm10,
        us_aqi: aqi,
        standard: 'cn',
      };
    }
  }

  return {
    forecast,
    alerts,
    air,
    updatedAt: obsEpoch,
    status: {
      id: 'qweather',
      name: '和风天气',
      role: '主业务源 · 实况 / 官方预警 / 空气质量',
      state: warningRes && airRes ? 'ok' : 'partial',
      updatedAt: obsEpoch,
      note:
        warningRes && airRes
          ? '实况、预警与空气质量来自和风天气；逐时 / 7 天曲线继续使用 Open-Meteo 多模式基线。'
          : '部分和风天气接口不可用，缺失项已回退到 Open-Meteo 基线。',
    },
  };
}

export function qweatherUnconfiguredStatus(): ISourceStatus {
  return {
    id: 'qweather',
    name: '和风天气',
    role: '主业务源 · 实况 / 官方预警 / 空气质量',
    state: 'unconfigured',
    note: '未配置 VITE_QWEATHER_KEY，当前由 Open-Meteo 综合预报接管；官方预警暂不可用。',
  };
}