import type { IAirQuality, IDailyPoint, IForecastResponse, IHourlyPoint, ILocation } from '@/types/weather';

export type SourceState = 'ok' | 'fallback' | 'partial' | 'error' | 'unconfigured';

export interface ISourceStatus {
  id: string;
  name: string;
  role: string;
  state: SourceState;
  updatedAt?: number;
  note?: string;
}

export interface IAlertItem {
  id: string;
  title: string;
  level: string;
  type: string;
  sender?: string;
  publishedAt?: number;
  startsAt?: number;
  endsAt?: number;
  description: string;
  official: boolean;
  source: string;
}

export interface IModelPoint {
  time: string;
  epoch: number;
  temp: number | null;
  feelsLike: number | null;
  precipProb: number | null;
  precip: number | null;
  weatherCode: number | null;
  windSpeed: number | null;
}

export interface IModelSeries {
  id: 'ecmwf' | 'gfs' | 'icon' | 'aifs';
  name: string;
  shortName: string;
  points: IModelPoint[];
}

export interface IConsensusPoint {
  time: string;
  epoch: number;
  temp: number | null;
  feelsLike: number | null;
  precipProb: number | null;
  tempSpread: number | null;
  probSpread: number | null;
  confidence: 'high' | 'medium' | 'low';
  sourcesUsed: number;
}

export interface IAiBrief {
  headline: string;
  body: string;
  divergence: string;
  advice: string;
  confidenceLabel: string;
  mode: 'llm' | 'template';
  generatedAt: number;
  cited: string[];
}

export type TemperatureMode = 'average' | 'feels';

export interface ICycleInfo {
  cycleKey: string;
  cycleStart: number;
  nextRefreshAt: number;
}

export interface IWeatherSnapshot {
  version: 1;
  cycleKey: string;
  cycleStart: number;
  nextRefreshAt: number;
  generatedAt: number;
  location: ILocation;
  forecast: IForecastResponse;
  hourly: IHourlyPoint[];
  daily: IDailyPoint[];
  air: IAirQuality | null;
  primarySource: 'qweather' | 'open-meteo';
  primaryLabel: string;
  sources: ISourceStatus[];
  alerts: IAlertItem[];
  models: IModelSeries[];
  consensus: IConsensusPoint[];
  aiBrief: IAiBrief;
  timezone: string;
  utcOffsetSeconds: number;
}