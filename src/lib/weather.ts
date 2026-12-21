import type {
  IDailyPoint,
  IForecastResponse,
  IHourlyPoint,
  IMinutePoint,
  IPrecipNowcast,
} from '@/types/weather';

export type WeatherIconKey =
  | 'sun'
  | 'moon'
  | 'partly-day'
  | 'partly-night'
  | 'cloud'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'snow'
  | 'sleet'
  | 'storm';

export type SkyVariant = 'clear-day' | 'clear-night' | 'cloudy' | 'rain' | 'snow' | 'fog' | 'storm';

export interface IWeatherMeta {
  label: string;
  icon: WeatherIconKey;
  sky: SkyVariant;
}

const SNOW_CODES = new Set([71, 73, 75, 77, 85, 86]);

export function getWeatherMeta(code: number, isDay: boolean): IWeatherMeta {
  switch (code) {
    case 0:
      return { label: '晴', icon: isDay ? 'sun' : 'moon', sky: isDay ? 'clear-day' : 'clear-night' };
    case 1:
      return { label: '晴间多云', icon: isDay ? 'partly-day' : 'partly-night', sky: isDay ? 'clear-day' : 'clear-night' };
    case 2:
      return { label: '多云', icon: isDay ? 'partly-day' : 'partly-night', sky: 'cloudy' };
    case 3:
      return { label: '阴', icon: 'cloud', sky: 'cloudy' };
    case 45:
    case 48:
      return { label: '雾', icon: 'fog', sky: 'fog' };
    case 51:
    case 53:
    case 55:
      return { label: '毛毛雨', icon: 'drizzle', sky: 'rain' };
    case 56:
    case 57:
      return { label: '冻毛毛雨', icon: 'drizzle', sky: 'rain' };
    case 61:
      return { label: '小雨', icon: 'rain', sky: 'rain' };
    case 63:
      return { label: '中雨', icon: 'rain', sky: 'rain' };
    case 65:
      return { label: '大雨', icon: 'rain', sky: 'rain' };
    case 66:
    case 67:
      return { label: '冻雨', icon: 'sleet', sky: 'rain' };
    case 71:
      return { label: '小雪', icon: 'snow', sky: 'snow' };
    case 73:
      return { label: '中雪', icon: 'snow', sky: 'snow' };
    case 75:
      return { label: '大雪', icon: 'snow', sky: 'snow' };
    case 77:
      return { label: '米雪', icon: 'snow', sky: 'snow' };
    case 80:
      return { label: '阵雨', icon: 'rain', sky: 'rain' };
    case 81:
      return { label: '阵雨', icon: 'rain', sky: 'rain' };
    case 82:
      return { label: '强阵雨', icon: 'rain', sky: 'rain' };
    case 85:
      return { label: '阵雪', icon: 'snow', sky: 'snow' };
    case 86:
      return { label: '强阵雪', icon: 'snow', sky: 'snow' };
    case 95:
      return { label: '雷阵雨', icon: 'storm', sky: 'storm' };
    case 96:
    case 99:
      return { label: '雷暴伴冰雹', icon: 'storm', sky: 'storm' };
    default:
      return { label: '多云', icon: isDay ? 'partly-day' : 'partly-night', sky: 'cloudy' };
  }
}

export function getSkyClass(sky: SkyVariant): string {
  switch (sky) {
    case 'clear-day':
      return 'sky-clear-day';
    case 'clear-night':
      return 'sky-clear-night sky-stars';
    case 'rain':
      return 'sky-rain';
    case 'snow':
      return 'sky-snow';
    case 'fog':
      return 'sky-fog';
    case 'storm':
      return 'sky-storm';
    default:
      return 'sky-cloudy';
  }
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/** Open-Meteo returns city-local ISO strings without an offset; convert them to a real epoch. */
export function parseCityTime(localIso: string, offsetSeconds: number): number {
  const normalized = localIso.length === 16 ? `${localIso}:00` : localIso;
  return Date.parse(`${normalized}Z`) - offsetSeconds * 1000;
}

export function formatCityClock(epoch: number, offsetSeconds: number): string {
  const date = new Date(epoch + offsetSeconds * 1000);
  return `${pad2(date.getUTCHours())}:${pad2(date.getUTCMinutes())}`;
}

export function formatCityDateLabel(epoch: number, offsetSeconds: number): string {
  const date = new Date(epoch + offsetSeconds * 1000);
  return `${date.getUTCMonth() + 1}月${date.getUTCDate()}日`;
}

export function formatCityDateTime(epoch: number, offsetSeconds: number): string {
  return `${formatCityDateLabel(epoch, offsetSeconds)} ${formatCityClock(epoch, offsetSeconds)}`;
}

export function dateKeyFromEpoch(epoch: number, offsetSeconds: number): string {
  const date = new Date(epoch + offsetSeconds * 1000);
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

export function weekdayLabel(dateKey: string): string {
  const date = new Date(`${dateKey}T00:00:00Z`);
  return ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][date.getUTCDay()];
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function thresholdFor(isSnow: boolean): number {
  return isSnow ? 0.03 : 0.08;
}

export function buildPrecipNowcast(forecast: IForecastResponse): IPrecipNowcast {
  const offset = forecast.utc_offset_seconds;
  const nowEpoch = parseCityTime(forecast.current.time, offset);
  const startEpoch = Math.floor(nowEpoch / 300000) * 300000;
  const m = forecast.minutely_15;
  const epochs = m.time.map((time) => parseCityTime(time, offset));
  const points: IMinutePoint[] = [];

  let cursor = 0;
  for (let i = 0; i <= 24; i += 1) {
    const target = startEpoch + i * 5 * 60 * 1000;
    while (cursor < epochs.length - 2 && epochs[cursor + 1] <= target) {
      cursor += 1;
    }
    const t0 = epochs[cursor];
    const t1 = epochs[Math.min(cursor + 1, epochs.length - 1)];
    const span = t1 - t0;
    const ratio = span > 0 ? clamp01((target - t0) / span) : 0;
    const atEnd = ratio >= 0.5 ? Math.min(cursor + 1, epochs.length - 1) : cursor;
    const precipitation = round2(m.precipitation[cursor] + (m.precipitation[Math.min(cursor + 1, epochs.length - 1)] - m.precipitation[cursor]) * ratio);
    const probability = Math.round(m.precipitation_probability[cursor] + (m.precipitation_probability[Math.min(cursor + 1, epochs.length - 1)] - m.precipitation_probability[cursor]) * ratio);
    const temperature = round1(m.temperature_2m[cursor] + (m.temperature_2m[Math.min(cursor + 1, epochs.length - 1)] - m.temperature_2m[cursor]) * ratio);
    const weatherCode = m.weather_code[atEnd] ?? forecast.current.weather_code;
    points.push({
      epoch: target,
      label: formatCityClock(target, offset),
      precipitation,
      probability,
      temperature,
      weatherCode,
      minutesFromNow: i * 5,
    });
  }

  const temperatures = points.map((point) => point.temperature);
  const codes = points.map((point) => point.weatherCode);
  const isSnow =
    codes.some((code) => SNOW_CODES.has(code)) ||
    (Math.min(...temperatures) <= 0 && codes.some((code) => code >= 51 && code !== 95 && code !== 96 && code !== 99));
  const threshold = thresholdFor(isSnow);
  const totalMm = round2(points.slice(0, 24).reduce((sum, point) => sum + point.precipitation * (5 / 60), 0));
  const peakIntensity = Math.max(...points.map((point) => point.precipitation));
  const maxProbability = Math.max(...points.map((point) => point.probability));
  const wetFlags = points.map((point) => point.precipitation >= threshold);
  const wetMinutes = wetFlags.filter(Boolean).length * 5;
  const currentlyWetting = wetFlags[0];
  const noun = isSnow ? '降雪' : '降雨';

  let headline = '';
  let detail = '';
  let startLabel: string | null = null;
  let endLabel: string | null = null;

  if (currentlyWetting) {
    let endIndex = wetFlags.findIndex((wet, index) => index > 0 && !wet);
    if (endIndex === -1) endIndex = wetFlags.length - 1;
    startLabel = points[0].label;
    endLabel = wetFlags[endIndex] ? null : points[endIndex].label;
    if (endLabel) {
      headline = `${noun}将在 ${endLabel} 前后减弱`;
      detail = `未来两小时累计约 ${totalMm.toFixed(1)} mm，峰值 ${peakIntensity.toFixed(1)} mm/h`;
    } else {
      headline = `未来两小时${noun}持续`;
      detail = `累计约 ${totalMm.toFixed(1)} mm，峰值 ${peakIntensity.toFixed(1)} mm/h`;
    }
  } else {
    const startIndex = wetFlags.findIndex(Boolean);
    if (startIndex === -1) {
      headline = '未来两小时无降水';
      detail = `降水概率最高 ${maxProbability}% · 当前${isSnow ? '气温偏低' : '云层变化平稳'}`;
    } else {
      startLabel = points[startIndex].label;
      let endIndex = wetFlags.findIndex((wet, index) => index > startIndex && !wet);
      if (endIndex === -1) endIndex = wetFlags.length - 1;
      const hasEnd = !wetFlags[endIndex];
      endLabel = hasEnd ? points[endIndex].label : null;
      if (endLabel) {
        headline = `${startLabel} 前后开始${noun}`;
        detail = `${startLabel}–${endLabel} 有一轮${noun}，累计约 ${totalMm.toFixed(1)} mm`;
      } else {
        headline = `${startLabel} 前后开始${noun}`;
        detail = `预计持续至两小时以后，累计约 ${totalMm.toFixed(1)} mm`;
      }
    }
  }

  return {
    points,
    totalMm,
    peakIntensity: round2(peakIntensity),
    maxProbability,
    isSnow,
    headline,
    detail,
    startLabel,
    endLabel,
    currentlyWetting,
    wetMinutes,
  };
}

export function buildHourlyPoints(forecast: IForecastResponse, count = 48): IHourlyPoint[] {
  const offset = forecast.utc_offset_seconds;
  const nowEpoch = parseCityTime(forecast.current.time, offset);
  const currentHourEpoch = Math.floor(nowEpoch / 3600000) * 3600000;
  const h = forecast.hourly;
  const todayKey = dateKeyFromEpoch(nowEpoch, offset);
  const tomorrowKey = dateKeyFromEpoch(nowEpoch + 86400000, offset);

  let startIndex = h.time.findIndex((time) => parseCityTime(time, offset) >= currentHourEpoch);
  if (startIndex === -1) startIndex = 0;

  const points: IHourlyPoint[] = [];
  for (let i = startIndex; i < h.time.length && points.length < count; i += 1) {
    const time = h.time[i];
    const epoch = parseCityTime(time, offset);
    const dateKey = time.slice(0, 10);
    const dayLabel = dateKey === todayKey ? '今天' : dateKey === tomorrowKey ? '明天' : `${Number(time.slice(5, 7))}月${Number(time.slice(8, 10))}日`;
    points.push({
      time,
      epoch,
      hourLabel: time.slice(11, 16),
      dayLabel,
      temperature: h.temperature_2m[i],
      apparentTemperature: h.apparent_temperature[i],
      precipitation: h.precipitation[i],
      probability: h.precipitation_probability[i],
      weatherCode: h.weather_code[i],
      windSpeed: h.wind_speed_10m[i],
      windDirection: h.wind_direction_10m[i],
      humidity: h.relative_humidity_2m[i],
      visibility: h.visibility[i],
      isDay: Boolean(h.is_day?.[i]),
    });
  }
  return points;
}

function mean(values: number[], fallback: number): number {
  const usable = values.filter((value) => Number.isFinite(value));
  if (usable.length === 0) return fallback;
  return usable.reduce((sum, value) => sum + value, 0) / usable.length;
}

function oneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

export function buildDailyPoints(forecast: IForecastResponse): IDailyPoint[] {
  const offset = forecast.utc_offset_seconds;
  const nowEpoch = parseCityTime(forecast.current.time, offset);
  const d = forecast.daily;
  const byDate = new Map<string, { temps: number[]; feels: number[] }>();
  forecast.hourly.time.forEach((time, index) => {
    const date = time.slice(0, 10);
    const bucket = byDate.get(date) ?? { temps: [], feels: [] };
    const temp = forecast.hourly.temperature_2m?.[index];
    const feels = forecast.hourly.apparent_temperature?.[index];
    if (Number.isFinite(temp)) bucket.temps.push(temp);
    if (Number.isFinite(feels)) bucket.feels.push(feels);
    byDate.set(date, bucket);
  });

  return d.time.map((date, i) => {
    const parts = date.split('-');
    const dayLabel = i === 0 ? '今天' : i === 1 ? '明天' : weekdayLabel(date);
    const bucket = byDate.get(date);
    const max = d.temperature_2m_max[i];
    const min = d.temperature_2m_min[i];
    const avgFallback = (max + min) / 2;
    const avg = oneDecimal(mean(bucket?.temps ?? [], avgFallback));
    const feelsFallback = mean(bucket?.feels ?? [], avgFallback);
    const feltMax = d.apparent_temperature_max?.[i] ?? (bucket?.feels.length ? Math.max(...bucket.feels) : max);
    const feltMin = d.apparent_temperature_min?.[i] ?? (bucket?.feels.length ? Math.min(...bucket.feels) : min);
    const apparentAvg = oneDecimal(mean(bucket?.feels ?? [], feelsFallback));
    return {
      date,
      epoch: parseCityTime(`${date}T00:00`, offset),
      dayLabel,
      dateLabel: `${Number(parts[1])}/${Number(parts[2])}`,
      weatherCode: d.weather_code[i],
      max,
      min,
      avg,
      apparentMax: oneDecimal(feltMax),
      apparentMin: oneDecimal(feltMin),
      apparentAvg,
      sunrise: d.sunrise[i],
      sunset: d.sunset[i],
      precipitationSum: d.precipitation_sum[i],
      precipitationProbability: d.precipitation_probability_max[i],
      windMax: d.wind_speed_10m_max[i],
      uvMax: d.uv_index_max[i],
      isToday: dateKeyFromEpoch(nowEpoch, offset) === date,
    };
  });
}

export function currentHourlyPoint(forecast: IForecastResponse): IHourlyPoint | null {
  return buildHourlyPoints(forecast, 1)[0] ?? null;
}

export function getPrecipitationLevel(mmPerHour: number): 0 | 1 | 2 | 3 | 4 {
  if (mmPerHour < 0.08) return 0;
  if (mmPerHour < 0.6) return 1;
  if (mmPerHour < 2.5) return 2;
  if (mmPerHour < 8) return 3;
  return 4;
}

export function windDirectionLabel(degrees: number): string {
  const directions = ['北风', '东北风', '东风', '东南风', '南风', '西南风', '西风', '西北风'];
  return directions[Math.round(degrees / 45) % 8];
}

export function windArrowRotation(degrees: number): number {
  return (degrees + 180) % 360;
}

export function getUvLabel(uv: number): string {
  if (uv < 3) return '低';
  if (uv < 6) return '中等';
  if (uv < 8) return '高';
  if (uv < 11) return '很高';
  return '极高';
}

export function getAqiInfo(aqi: number, standard: 'us' | 'cn' = 'us'): { label: string; color: string } {
  if (standard === 'us') {
    if (aqi <= 50) return { label: '优', color: 'var(--chart-5)' };
    if (aqi <= 100) return { label: '良', color: 'var(--chart-2)' };
    if (aqi <= 150) return { label: '敏感人群不健康', color: 'var(--chart-4)' };
    if (aqi <= 200) return { label: '不健康', color: 'var(--chart-4)' };
    if (aqi <= 300) return { label: '非常不健康', color: 'var(--chart-4)' };
    return { label: '危险', color: 'var(--chart-4)' };
  }
  if (aqi <= 50) return { label: '优', color: 'var(--chart-5)' };
  if (aqi <= 100) return { label: '良', color: 'var(--chart-2)' };
  if (aqi <= 150) return { label: '轻度污染', color: 'var(--chart-4)' };
  if (aqi <= 200) return { label: '中度污染', color: 'var(--chart-4)' };
  if (aqi <= 300) return { label: '重度污染', color: 'var(--chart-4)' };
  return { label: '严重污染', color: 'var(--chart-4)' };
}

export function formatVisibility(meters: number): string {
  if (!Number.isFinite(meters)) return '—';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function roundTemperature(value: number): number {
  return Math.round(value);
}

export function formatTemperature(value: number): string {
  return `${Math.round(value)}°`;
}