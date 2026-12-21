import { createContext, useContext } from 'react';
import type {
  IAirQuality,
  IDailyPoint,
  IForecastResponse,
  IHourlyPoint,
  ILocation,
  IPrecipNowcast,
} from '@/types/weather';
import type {
  IAlertItem,
  IAiBrief,
  IConsensusPoint,
  ICycleInfo,
  IModelSeries,
  ISourceStatus,
  IWeatherSnapshot,
  TemperatureMode,
} from '@/types/snapshot';

export interface IWeatherContext {
  location: ILocation;
  selectLocation: (location: ILocation) => void;
  refresh: () => void;
  retry: () => void;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  forecast: IForecastResponse | null;
  air: IAirQuality | null;
  nowcast: IPrecipNowcast | null;
  hourly: IHourlyPoint[];
  daily: IDailyPoint[];
  currentHourly: IHourlyPoint | null;
  snapshot: IWeatherSnapshot | null;
  cycle: ICycleInfo;
  sources: ISourceStatus[];
  alerts: IAlertItem[];
  models: IModelSeries[];
  consensus: IConsensusPoint[];
  aiBrief: IAiBrief | null;
  primarySource: 'qweather' | 'open-meteo' | null;
  primaryLabel: string;
  tempMode: TemperatureMode;
  setTempMode: (mode: TemperatureMode) => void;
  toggleTempMode: () => void;
}

export const WeatherContext = createContext<IWeatherContext | null>(null);

export function useWeather(): IWeatherContext {
  const context = useContext(WeatherContext);
  if (!context) {
    throw new Error('useWeather 必须在 WeatherProvider 内使用');
  }
  return context;
}