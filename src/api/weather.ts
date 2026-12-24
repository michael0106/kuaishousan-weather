import { fetchJsonWithDeadline } from '@/lib/http';
import { parseCityTime } from '@/lib/weather';
import type { IAirQuality, IForecastResponse, ILocation, IWeatherBundle } from '@/types/weather';
import type { IModelPoint, IModelSeries } from '@/types/snapshot';

const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const AIR_QUALITY_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality';

const CURRENT_FIELDS = [
  'temperature_2m',
  'relative_humidity_2m',
  'apparent_temperature',
  'is_day',
  'precipitation',
  'weather_code',
  'cloud_cover',
  'pressure_msl',
  'wind_speed_10m',
  'wind_direction_10m',
  'wind_gusts_10m',
].join(',');

const MINUTELY_FIELDS = ['precipitation', 'precipitation_probability', 'temperature_2m', 'weather_code'].join(',');

const HOURLY_FIELDS = [
  'temperature_2m',
  'relative_humidity_2m',
  'apparent_temperature',
  'precipitation_probability',
  'precipitation',
  'weather_code',
  'cloud_cover',
  'visibility',
  'wind_speed_10m',
  'wind_direction_10m',
  'uv_index',
  'is_day',
].join(',');

const DAILY_FIELDS = [
  'weather_code',
  'temperature_2m_max',
  'temperature_2m_min',
  'apparent_temperature_max',
  'apparent_temperature_min',
  'sunrise',
  'sunset',
  'precipitation_sum',
  'precipitation_probability_max',
  'wind_speed_10m_max',
  'uv_index_max',
].join(',');

const MODEL_HOURLY_FIELDS = [
  'temperature_2m',
  'apparent_temperature',
  'precipitation_probability',
  'precipitation',
  'weather_code',
  'wind_speed_10m',
].join(',');

interface IGeocodingResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  country?: string;
  admin1?: string;
  population?: number;
}

interface IGeocodingResponse {
  results?: IGeocodingResult[];
}

interface IAirQualityResponse {
  current?: {
    time?: string;
    pm2_5?: number;
    pm10?: number;
    us_aqi?: number;
  };
}

interface IModelForecastResponse {
  utc_offset_seconds?: number;
  hourly?: Record<string, Array<number | string | null> | undefined>;
}

interface IGetJsonOptions {
  timeoutMs?: number;
  priority?: RequestPriority;
}

async function getJson<T>(url: string, signal?: AbortSignal, options: IGetJsonOptions = {}): Promise<T> {
  return fetchJsonWithDeadline<T>(url, {
    signal,
    timeoutMs: options.timeoutMs ?? 12000,
    priority: options.priority ?? 'auto',
  });
}

export async function fetchForecast(
  location: ILocation,
  signal?: AbortSignal,
  priority: RequestPriority = 'auto',
): Promise<IForecastResponse> {
  const params = new URLSearchParams({
    latitude: String(location.latitude),
    longitude: String(location.longitude),
    current: CURRENT_FIELDS,
    minutely_15: MINUTELY_FIELDS,
    hourly: HOURLY_FIELDS,
    daily: DAILY_FIELDS,
    timezone: 'auto',
    forecast_days: '7',
  });
  return getJson<IForecastResponse>(`${FORECAST_URL}?${params.toString()}`, signal, { priority });
}

async function fetchAirQuality(
  location: ILocation,
  signal?: AbortSignal,
  priority: RequestPriority = 'auto',
): Promise<IAirQuality | null> {
  const params = new URLSearchParams({
    latitude: String(location.latitude),
    longitude: String(location.longitude),
    current: 'pm2_5,pm10,us_aqi',
    timezone: 'auto',
  });
  const data = await getJson<IAirQualityResponse>(`${AIR_QUALITY_URL}?${params.toString()}`, signal, {
    timeoutMs: 10000,
    priority,
  });
  const current = data.current;
  if (
    !current ||
    typeof current.pm2_5 !== 'number' ||
    typeof current.pm10 !== 'number' ||
    typeof current.us_aqi !== 'number'
  ) {
    return null;
  }
  return {
    time: current.time ?? '',
    pm2_5: current.pm2_5,
    pm10: current.pm10,
    us_aqi: current.us_aqi,
    standard: 'us',
  };
}

export async function fetchWeatherBundle(
  location: ILocation,
  signal?: AbortSignal,
  priority: RequestPriority = 'auto',
): Promise<IWeatherBundle> {
  const [forecast, air] = await Promise.all([
    fetchForecast(location, signal, priority),
    fetchAirQuality(location, signal, priority).catch((error: unknown) => {
      if (signal?.aborted) throw error;
      return null;
    }),
  ]);
  return { forecast, air };
}

const MODEL_SPECS: Array<{
  suffix: string;
  id: IModelSeries['id'];
  name: string;
  shortName: string;
}> = [
  { suffix: 'ecmwf_ifs025', id: 'ecmwf', name: 'ECMWF IFS', shortName: 'ECMWF' },
  { suffix: 'ncep_gfs_global', id: 'gfs', name: 'NOAA GFS', shortName: 'GFS' },
  { suffix: 'icon_seamless', id: 'icon', name: 'DWD ICON', shortName: 'ICON' },
  { suffix: 'ecmwf_aifs025_single', id: 'aifs', name: 'ECMWF AIFS', shortName: 'AIFS' },
];

function finiteOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export async function fetchModelSeries(
  location: ILocation,
  signal?: AbortSignal,
  priority: RequestPriority = 'auto',
): Promise<IModelSeries[]> {
  const params = new URLSearchParams({
    latitude: String(location.latitude),
    longitude: String(location.longitude),
    hourly: MODEL_HOURLY_FIELDS,
    models: MODEL_SPECS.map((spec) => spec.suffix).join(','),
    forecast_days: '7',
    timezone: 'auto',
  });
  const data = await getJson<IModelForecastResponse>(`${FORECAST_URL}?${params.toString()}`, signal, { priority });
  const hourly = data.hourly;
  const times = hourly?.time;
  if (!hourly || !Array.isArray(times)) return [];
  const offset = data.utc_offset_seconds ?? 0;

  const series: IModelSeries[] = [];
  for (const spec of MODEL_SPECS) {
    const temp = hourly[`temperature_2m_${spec.suffix}`];
    if (!Array.isArray(temp)) continue;
    const feels = hourly[`apparent_temperature_${spec.suffix}`];
    const prob = hourly[`precipitation_probability_${spec.suffix}`];
    const precip = hourly[`precipitation_${spec.suffix}`];
    const code = hourly[`weather_code_${spec.suffix}`];
    const wind = hourly[`wind_speed_10m_${spec.suffix}`];
    const points: IModelPoint[] = [];
    for (let i = 0; i < times.length; i += 1) {
      const time = times[i];
      if (typeof time !== 'string') continue;
      points.push({
        time,
        epoch: parseCityTime(time, offset),
        temp: finiteOrNull(temp?.[i]),
        feelsLike: finiteOrNull(feels?.[i]),
        precipProb: finiteOrNull(prob?.[i]),
        precip: finiteOrNull(precip?.[i]),
        weatherCode: finiteOrNull(code?.[i]),
        windSpeed: finiteOrNull(wind?.[i]),
      });
    }
    if (points.length > 0) {
      series.push({ id: spec.id, name: spec.name, shortName: spec.shortName, points });
    }
  }
  return series;
}

export async function searchLocations(query: string, signal?: AbortSignal): Promise<ILocation[]> {
  const keyword = query.trim();
  if (!keyword) return [];
  const params = new URLSearchParams({
    name: keyword,
    count: '8',
    language: 'zh',
    format: 'json',
  });
  const data = await getJson<IGeocodingResponse>(`${GEOCODING_URL}?${params.toString()}`, signal, {
    timeoutMs: 8000,
    priority: 'high',
  });
  const seen = new Set<string>();
  const results: ILocation[] = [];
  for (const item of data.results ?? []) {
    const key = `${item.name}|${item.admin1 ?? ''}|${item.country ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    results.push({
      id: `geo-${item.id}`,
      name: item.name,
      admin1: item.admin1,
      country: item.country,
      latitude: item.latitude,
      longitude: item.longitude,
    });
  }
  return results;
}