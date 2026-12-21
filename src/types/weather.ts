// EXPORTS: ICoordinates{latitude,longitude}, ILocation{id,name,admin1,country,latitude,longitude}, ICurrentWeather, IMinutely15Data, IHourlyData, IDailyData, IForecastResponse, IAirQuality, IWeatherBundle, IMinutePoint, IPrecipNowcast, IHourlyPoint, IDailyPoint

export interface ICoordinates {
  latitude: number;
  longitude: number;
}

export interface ILocation extends ICoordinates {
  id: string;
  name: string;
  admin1?: string;
  country?: string;
}

export interface ICurrentWeather {
  time: string;
  interval: number;
  temperature_2m: number;
  relative_humidity_2m: number;
  apparent_temperature: number;
  is_day: number;
  precipitation: number;
  weather_code: number;
  cloud_cover: number;
  pressure_msl: number;
  wind_speed_10m: number;
  wind_direction_10m: number;
  wind_gusts_10m: number;
}

export interface IMinutely15Data {
  time: string[];
  precipitation: number[];
  precipitation_probability: number[];
  temperature_2m: number[];
  weather_code: number[];
}

export interface IHourlyData {
  time: string[];
  temperature_2m: number[];
  relative_humidity_2m: number[];
  apparent_temperature: number[];
  precipitation_probability: number[];
  precipitation: number[];
  weather_code: number[];
  cloud_cover: number[];
  visibility: number[];
  wind_speed_10m: number[];
  wind_direction_10m: number[];
  uv_index: number[];
  is_day: number[];
}

export interface IDailyData {
  time: string[];
  weather_code: number[];
  temperature_2m_max: number[];
  temperature_2m_min: number[];
  apparent_temperature_max?: number[];
  apparent_temperature_min?: number[];
  sunrise: string[];
  sunset: string[];
  precipitation_sum: number[];
  precipitation_probability_max: number[];
  wind_speed_10m_max: number[];
  uv_index_max: number[];
}

export interface IForecastResponse {
  latitude: number;
  longitude: number;
  utc_offset_seconds: number;
  timezone: string;
  timezone_abbreviation: string;
  current: ICurrentWeather;
  minutely_15: IMinutely15Data;
  hourly: IHourlyData;
  daily: IDailyData;
}

export interface IAirQuality {
  time: string;
  pm2_5: number;
  pm10: number;
  /** AQI value in the scale named by `standard` (Open-Meteo = US AQI, QWeather = China HJ 633 AQI). */
  us_aqi: number;
  standard?: 'us' | 'cn';
}

export interface IWeatherBundle {
  forecast: IForecastResponse;
  air: IAirQuality | null;
}

export interface IMinutePoint {
  epoch: number;
  label: string;
  precipitation: number;
  probability: number;
  temperature: number;
  weatherCode: number;
  minutesFromNow: number;
}

export interface IPrecipNowcast {
  points: IMinutePoint[];
  totalMm: number;
  peakIntensity: number;
  maxProbability: number;
  isSnow: boolean;
  headline: string;
  detail: string;
  startLabel: string | null;
  endLabel: string | null;
  currentlyWetting: boolean;
  wetMinutes: number;
}

export interface IHourlyPoint {
  time: string;
  epoch: number;
  hourLabel: string;
  dayLabel: string;
  temperature: number;
  apparentTemperature: number;
  precipitation: number;
  probability: number;
  weatherCode: number;
  windSpeed: number;
  windDirection: number;
  humidity: number;
  visibility: number;
  isDay: boolean;
}

export interface IDailyPoint {
  date: string;
  epoch: number;
  dayLabel: string;
  dateLabel: string;
  weatherCode: number;
  max: number;
  min: number;
  avg: number;
  apparentMax: number;
  apparentMin: number;
  apparentAvg: number;
  sunrise: string;
  sunset: string;
  precipitationSum: number;
  precipitationProbability: number;
  windMax: number;
  uvMax: number;
  isToday: boolean;
}