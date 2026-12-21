import { getWeatherMeta, parseCityTime } from '@/lib/weather';
import type { IAiBrief, IAlertItem, IConsensusPoint, IModelPoint, IModelSeries } from '@/types/snapshot';
import type { IAirQuality, IDailyPoint, IForecastResponse, IHourlyPoint } from '@/types/weather';

const CORE_MODEL_IDS: Array<IModelSeries['id']> = ['ecmwf', 'gfs', 'icon'];

function finiteValues(values: Array<number | null | undefined>): number[] {
  return values.filter((value): value is number => typeof value === 'number' && Number.isFinite(value));
}

function median(values: number[]): number {
  if (values.length === 0) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function buildConsensus(models: IModelSeries[], hourly: IHourlyPoint[]): IConsensusPoint[] {
  const coreMaps = CORE_MODEL_IDS.map((id) => models.find((model) => model.id === id))
    .filter((model): model is IModelSeries => Boolean(model))
    .map((model) => {
      const map = new Map<number, IModelPoint>();
      for (const point of model.points) map.set(Math.round(point.epoch / 1000), point);
      return map;
    });

  return hourly.map((hour) => {
    const key = Math.round(hour.epoch / 1000);
    const points = coreMaps
      .map((map) => map.get(key))
      .filter((point): point is IModelPoint => Boolean(point));
    const temps = finiteValues(points.map((point) => point.temp));
    const feels = finiteValues(points.map((point) => point.feelsLike));
    const probs = finiteValues(points.map((point) => point.precipProb));
    const tempSpread = temps.length >= 2 ? Math.max(...temps) - Math.min(...temps) : null;
    const probSpread = probs.length >= 2 ? Math.max(...probs) - Math.min(...probs) : null;
    const sourcesUsed = Math.max(temps.length, probs.length);
    let confidence: IConsensusPoint['confidence'] = 'low';
    if (sourcesUsed >= 3 && tempSpread !== null && tempSpread <= 1.8 && (probSpread === null || probSpread <= 30)) {
      confidence = 'high';
    } else if (sourcesUsed >= 2 && tempSpread !== null && tempSpread <= 3.5 && (probSpread === null || probSpread <= 55)) {
      confidence = 'medium';
    }
    return {
      time: hour.time,
      epoch: hour.epoch,
      temp: temps.length ? round1(median(temps)) : null,
      feelsLike: feels.length ? round1(median(feels)) : null,
      precipProb: probs.length ? Math.round(median(probs)) : null,
      tempSpread: tempSpread === null ? null : round1(tempSpread),
      probSpread: probSpread === null ? null : Math.round(probSpread),
      confidence,
      sourcesUsed,
    };
  });
}

function nearestPoint<T extends { epoch: number }>(points: T[], targetEpoch: number, maxDistanceMs = 45 * 60 * 1000): T | null {
  let best: T | null = null;
  let bestDistance = Infinity;
  for (const point of points) {
    const distance = Math.abs(point.epoch - targetEpoch);
    if (distance < bestDistance) {
      best = point;
      bestDistance = distance;
    }
  }
  return bestDistance <= maxDistanceMs ? best : null;
}

interface IAiBriefInput {
  forecast: IForecastResponse;
  hourly: IHourlyPoint[];
  daily: IDailyPoint[];
  models: IModelSeries[];
  consensus: IConsensusPoint[];
  alerts: IAlertItem[];
  air: IAirQuality | null;
}

export function buildAiBrief(input: IAiBriefInput): IAiBrief {
  const { forecast, hourly, daily, models, consensus, alerts, air } = input;
  const offset = forecast.utc_offset_seconds;
  const currentEpoch = parseCityTime(forecast.current.time, offset);
  const currentMeta = getWeatherMeta(forecast.current.weather_code, Boolean(forecast.current.is_day));

  const future = hourly
    .filter((point) => point.epoch >= currentEpoch - 30 * 60 * 1000)
    .slice(0, 48);
  const next24 = future.slice(0, 24);
  const peakPoint = next24.reduce<IHourlyPoint | null>(
    (best, point) => (!best || point.probability > best.probability ? point : best),
    null,
  );
  const peakProb = peakPoint?.probability ?? 0;
  const peakTime = peakPoint ? peakPoint.time.slice(11, 16) : null;
  const precip24 = round1(next24.reduce((sum, point) => sum + (point.precipitation ?? 0), 0));
  const next6 = future.find((point) => point.epoch >= currentEpoch + 5 * 60 * 60 * 1000) ?? future[Math.min(6, future.length - 1)] ?? null;
  const delta6 = next6 ? next6.temperature - forecast.current.temperature_2m : 0;
  const tempTrend = delta6 <= -1 ? '逐步转凉' : delta6 >= 1 ? '略有回暖' : '变化不大';

  const today = daily[0] ?? null;
  const headline = alerts.length
    ? `官方${alerts[0].type}预警生效：${alerts[0].title}`
    : `当前${currentMeta.label} ${Math.round(forecast.current.temperature_2m)}°，未来 6 小时${tempTrend}，降水${peakProb >= 50 ? '信号值得关注' : '概率有限'}`;

  const bodyParts: string[] = [`今日 ${Math.round(today?.max ?? forecast.current.temperature_2m)}° / ${Math.round(today?.min ?? forecast.current.temperature_2m)}°`];
  bodyParts.push(`未来 24 小时降水概率峰值 ${Math.round(peakProb)}%${peakTime ? `（${peakTime} 前后）` : ''}，主预报累计约 ${precip24} mm`);
  if (air) bodyParts.push(`空气质量 AQI ${Math.round(air.us_aqi)}`);
  const body = `${bodyParts.join('；')}。`;

  const targetEpoch = currentEpoch + 12 * 60 * 60 * 1000;
  const targetPrimary = nearestPoint(future, targetEpoch);
  const targetConsensus = nearestPoint(
    consensus.filter((point) => point.temp !== null),
    targetEpoch,
  );
  const modelCount = models.filter((model) => CORE_MODEL_IDS.includes(model.id)).length;
  const upcomingConsensus = consensus.slice(0, 24).filter((point) => point.sourcesUsed > 0);
  const highCount = upcomingConsensus.filter((point) => point.confidence === 'high').length;
  const confidenceLevel =
    upcomingConsensus.length === 0
      ? 'low'
      : highCount / upcomingConsensus.length >= 0.66
        ? 'high'
        : highCount / upcomingConsensus.length >= 0.33
          ? 'medium'
          : 'low';
  const confidenceLabel =
    confidenceLevel === 'high'
      ? `较高 · ${modelCount} 个独立模式大体一致`
      : confidenceLevel === 'medium'
        ? `中等 · ${modelCount} 个独立模式存在分歧`
        : modelCount > 0
          ? `偏低 · 模式间分歧较大`
          : '暂缺独立模式数据';

  let divergence: string;
  if (targetPrimary && targetConsensus && targetConsensus.temp !== null) {
    const tempDiff = round1(targetPrimary.temperature - targetConsensus.temp);
    const probDiff = targetConsensus.precipProb === null ? 0 : Math.round(targetPrimary.probability - targetConsensus.precipProb);
    if (Math.abs(tempDiff) >= 2 || Math.abs(probDiff) >= 30) {
      divergence = `12 小时后主预报 ${Math.round(targetPrimary.temperature)}°，ECMWF / GFS / ICON 共识 ${Math.round(targetConsensus.temp)}°（相差 ${Math.abs(tempDiff)}°）；降水概率差 ${Math.abs(probDiff)} 个百分点，建议关注下一周期是否收敛。`;
    } else {
      divergence = `12 小时后主预报 ${Math.round(targetPrimary.temperature)}°，独立共识 ${Math.round(targetConsensus.temp)}°，温差 ${Math.abs(tempDiff)}°、降水概率差 ${Math.abs(probDiff)} 个百分点，整体判断接近。`;
    }
  } else {
    divergence = modelCount > 0
      ? '独立模式数据在目标时段不完整，暂无法计算主预报与共识的差异。'
      : '独立模式数据暂不可用，当前仅展示主预报。';
  }

  let advice: string;
  if (alerts.length > 0) {
    advice = '请以官方预警为准，减少不必要的户外活动，并持续关注下一周期更新。';
  } else if (today && today.min <= 0) {
    advice = '早晚气温接近或低于 0°，注意保暖，骑行和步行留意结冰路面。';
  } else if ((today?.max ?? 0) >= 33) {
    advice = '午间气温偏高，注意补水、防晒，避免长时间暴晒。';
  } else if (forecast.current.wind_speed_10m >= 40) {
    advice = '风力偏大，注意高空坠物，骑行和高空作业请留意安全。';
  } else if (peakProb >= 60) {
    advice = '未来 24 小时降水信号偏强，建议携带雨具，并为通勤预留时间。';
  } else {
    advice = '天气节奏较平稳，适合按计划出行；出门前可以再看一次 15 分钟快照。';
  }

  const cited = ['open-meteo', ...models.map((model) => model.id), ...(alerts.length ? ['qweather'] : [])];
  return {
    headline,
    body,
    divergence,
    advice,
    confidenceLabel,
    mode: 'template',
    generatedAt: Date.now(),
    cited: Array.from(new Set(cited)),
  };
}

export function buildCurrentModelSummary(models: IModelSeries[], currentEpoch: number): Array<{ id: string; shortName: string; temp: number | null; label: string }> {
  const result: Array<{ id: string; shortName: string; temp: number | null; label: string }> = [];
  for (const model of models) {
    const point = nearestPoint(model.points, currentEpoch, 90 * 60 * 1000);
    if (!point) continue;
    result.push({
      id: model.id,
      shortName: model.shortName,
      temp: point.temp,
      label: CORE_MODEL_IDS.includes(model.id) ? '独立共识' : 'AI 模式对照',
    });
  }
  return result;
}