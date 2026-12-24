import { Link } from 'react-router-dom';
import {
  Cloud,
  Droplets,
  Gauge,
  Navigation2,
  Radar,
  ShieldAlert,
  Sunrise,
  Sunset,
  Wind,
} from 'lucide-react';
import TemperatureModeToggle from '@/components/TemperatureModeToggle';
import WeatherIcon from '@/components/WeatherIcon';
import { useWeather } from '@/context/weather-context';
import { formatLocalClock } from '@/lib/cycle';
import {
  dateKeyFromEpoch,
  formatCityClock,
  formatCityDateLabel,
  getSkyClass,
  getWeatherMeta,
  parseCityTime,
  roundTemperature,
  weekdayLabel,
  windDirectionLabel,
} from '@/lib/weather';
import { cn } from '@/lib/utils';

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export default function SkyHero() {
  const {
    forecast,
    daily,
    location,
    tempMode,
    snapshot,
    cycle,
    alerts,
    primarySource,
    nowcast,
  } = useWeather();
  if (!forecast) return null;

  const current = forecast.current;
  const offset = forecast.utc_offset_seconds;
  const nowEpoch = parseCityTime(current.time, offset);
  const today = daily[0];
  const meta = getWeatherMeta(current.weather_code, Boolean(current.is_day));
  const dateLabel = formatCityDateLabel(nowEpoch, offset);
  const weekday = weekdayLabel(dateKeyFromEpoch(nowEpoch, offset));
  const sunrise = today?.sunrise?.slice(11, 16) ?? '—';
  const sunset = today?.sunset?.slice(11, 16) ?? '—';
  const sunriseEpoch = today?.sunrise ? parseCityTime(today.sunrise, offset) : NaN;
  const sunsetEpoch = today?.sunset ? parseCityTime(today.sunset, offset) : NaN;
  const hasArc = Number.isFinite(sunriseEpoch) && Number.isFinite(sunsetEpoch) && sunsetEpoch > sunriseEpoch;
  const daylightProgress = hasArc ? clamp01((nowEpoch - sunriseEpoch) / (sunsetEpoch - sunriseEpoch)) : 0;
  const isDaylight = hasArc && nowEpoch >= sunriseEpoch && nowEpoch <= sunsetEpoch;

  const displayTemp = tempMode === 'feels' ? current.apparent_temperature : current.temperature_2m;
  const secondaryTemp =
    tempMode === 'feels'
      ? `气温 ${roundTemperature(current.temperature_2m)}°`
      : `体感 ${roundTemperature(current.apparent_temperature)}°`;
  const snapshotClock = formatLocalClock(snapshot?.generatedAt ?? cycle.cycleStart);
  const isStaleSnapshot = Boolean(snapshot && snapshot.cycleKey !== cycle.cycleKey);

  const stats = [
    { icon: Droplets, label: '湿度', value: `${Math.round(current.relative_humidity_2m)}%` },
    { icon: Wind, label: '风速', value: `${Math.round(current.wind_speed_10m)} km/h` },
    { icon: Cloud, label: '云量', value: `${Math.round(current.cloud_cover)}%` },
    { icon: Gauge, label: '气压', value: `${Math.round(current.pressure_msl)} hPa` },
  ];

  return (
    <section
      aria-label={`${location.name}当前天气`}
      className={cn(
        'sky-panel relative isolate overflow-hidden rounded-[26px] px-5 py-6 shadow-[0_18px_40px_-20px_rgba(10,35,80,0.45)] sm:rounded-[28px] sm:px-8 sm:py-8',
        getSkyClass(meta.sky),
        meta.sky === 'clear-night' && 'sky-stars',
      )}
    >
      {/* Uniform dark scrim guarantees >=4.5:1 for white typography across every sky gradient. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-black/24" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-linear-to-t from-black/24 to-transparent"
      />

      <div className="relative z-10 text-white">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[13px] font-medium text-white/90">
            {dateLabel} · {weekday} · 更新于 {snapshotClock}
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            {alerts.length > 0 ? (
              <Link
                to="/cloudmap"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-white px-3 text-[12px] font-semibold text-[#8a2c0d] shadow-sm transition-transform active:scale-[0.97]"
              >
                <ShieldAlert className="size-3.5" strokeWidth={2} />
                官方预警 {alerts.length} 条
              </Link>
            ) : null}
            {isStaleSnapshot ? (
              <span className="hero-glass inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-medium text-white">
                待同步快照
              </span>
            ) : null}
            <TemperatureModeToggle compact onSky />
          </div>
        </div>

        <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_352px] lg:items-end lg:gap-10">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h1 className="text-[32px] font-semibold leading-tight tracking-[-0.03em] text-white sm:text-[40px]">
                {location.name}
              </h1>
              {location.admin1 ? (
                <span className="text-[15px] font-normal text-white/85">{location.admin1}</span>
              ) : null}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-4 sm:gap-x-8">
              <p className="font-display text-[108px] font-light leading-[0.85] tracking-[-0.055em] text-white tabular-nums sm:text-[144px]">
                {roundTemperature(displayTemp)}°
              </p>
              <div className="min-w-0 pb-1">
                <div className="flex items-center gap-2.5">
                  <WeatherIcon
                    code={current.weather_code}
                    isDay={Boolean(current.is_day)}
                    className="size-8 text-white sm:size-9"
                    strokeWidth={1.75}
                  />
                  <p className="text-[24px] font-medium tracking-[-0.02em] text-white sm:text-[28px]">
                    {meta.label}
                  </p>
                </div>
                {today ? (
                  <p className="mt-2 text-[15px] font-medium text-white/95 tabular-nums sm:text-[16px]">
                    最高 {roundTemperature(today.max)}° · 最低 {roundTemperature(today.min)}°
                  </p>
                ) : null}
                <p className="mt-1 text-[13px] text-white/90">{secondaryTemp}</p>
              </div>
            </div>

            <p className="mt-6 max-w-[560px] text-[17px] font-medium leading-snug tracking-[-0.01em] text-white sm:text-[20px]">
              {nowcast?.headline ?? `${meta.label}，注意关注临近天气变化。`}
            </p>
            {nowcast?.detail ? (
              <p className="mt-1.5 max-w-[560px] text-[14px] leading-relaxed text-white/90">{nowcast.detail}</p>
            ) : null}

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                to="/cloudmap"
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 text-[15px] font-semibold text-[#0a4b9e] shadow-sm transition-all duration-200 hover:bg-white/95 active:scale-[0.97]"
              >
                <Radar className="size-4" strokeWidth={2.1} />
                查看降水云图
              </Link>
              <Link
                to="/forecast?range=120"
                className="inline-flex min-h-11 items-center rounded-full bg-black/24 px-4 text-[14px] font-medium text-white ring-1 ring-white/35 transition-all duration-200 hover:bg-black/34 active:scale-[0.97]"
              >
                未来 2 小时分时
              </Link>
            </div>
          </div>

          <div className="min-w-0">
            <div className="hero-glass rounded-[20px] p-4 sm:p-5">
              <div className="grid grid-cols-2 gap-x-4 gap-y-4">
                {stats.map((stat) => {
                  const Icon = stat.icon;
                  return (
                    <div key={stat.label} className="min-w-0">
                      <p className="flex items-center gap-1.5 text-[12px] font-medium text-white/85">
                        <Icon className="size-3.5" strokeWidth={2} />
                        {stat.label}
                      </p>
                      <p className="mt-1 text-[22px] font-medium leading-none tracking-[-0.02em] text-white tabular-nums">
                        {stat.value}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 border-t border-white/20 pt-4">
                <div className="flex items-center justify-between text-[12px] font-medium text-white/90 tabular-nums">
                  <span className="flex items-center gap-1.5">
                    <Sunrise className="size-3.5" strokeWidth={2} />
                    日出 {sunrise}
                  </span>
                  <span className="flex items-center gap-1.5">
                    日落 {sunset}
                    <Sunset className="size-3.5" strokeWidth={2} />
                  </span>
                </div>
                <div className="relative mt-2.5 h-9" aria-hidden="true">
                  <svg viewBox="0 0 320 36" preserveAspectRatio="none" className="h-full w-full overflow-visible">
                    <path
                      d="M4 30 Q 160 -12 316 30"
                      fill="none"
                      stroke="white"
                      strokeOpacity="0.35"
                      strokeWidth="1.2"
                      strokeDasharray="3 5"
                    />
                    <path
                      d="M4 30 Q 160 -12 316 30"
                      fill="none"
                      stroke="#ffd60a"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeDasharray="330"
                      strokeDashoffset={isDaylight ? 330 * (1 - daylightProgress) : 330}
                    />
                  </svg>
                  {hasArc ? (
                    <span
                      className="absolute flex size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#ffd60a] ring-3 ring-white/35 transition-[left,top] duration-700"
                      style={{
                        left: `${4 + daylightProgress * 96}%`,
                        top: `${isDaylight ? 83 - Math.sin(daylightProgress * Math.PI) * 64 : 83}%`,
                        opacity: isDaylight ? 1 : 0.5,
                      }}
                      title={isDaylight ? `白昼进度 ${Math.round(daylightProgress * 100)}%` : '当前处于夜间'}
                    />
                  ) : null}
                </div>
              </div>
            </div>

            <p className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1 text-[12px] text-white/90">
              <span className="inline-flex items-center gap-1">
                <Navigation2 className="size-3.5" strokeWidth={2} />
                {windDirectionLabel(current.wind_direction_10m)} · 阵风 {Math.round(current.wind_gusts_10m)} km/h
              </span>
              <span className="tabular-nums">
                观测 {formatCityClock(nowEpoch, offset)} ·{' '}
                {primarySource === 'qweather' ? '和风天气' : 'Open-Meteo'}
              </span>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
