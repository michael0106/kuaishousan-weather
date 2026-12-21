import { Cloud, Droplets, Gauge, ShieldAlert, Sunrise, Sunset, Wind } from 'lucide-react';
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
  const { forecast, daily, location, tempMode, snapshot, cycle, alerts, primarySource } = useWeather();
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
      className={cn(
        'sky-panel hero-text-shadow relative isolate overflow-hidden rounded-[28px] border border-foreground/10 px-5 py-5 shadow-xl sm:px-7 sm:py-7 lg:px-8',
        getSkyClass(meta.sky),
      )}
    >
      <div aria-hidden="true" className="instrument-grid pointer-events-none absolute inset-0 opacity-35" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-28 -top-44 size-[460px] rounded-full border border-foreground/10" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-24 size-[320px] rounded-full border border-foreground/12" />
      <WeatherIcon
        code={current.weather_code}
        isDay={Boolean(current.is_day)}
        className="pointer-events-none absolute -bottom-12 -right-6 hidden size-[280px] text-foreground/[0.07] lg:block"
        strokeWidth={0.7}
      />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-linear-to-t from-background/50 via-transparent to-transparent" />

      <div className="relative z-10">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-[11px] font-semibold tracking-[0.16em] text-foreground/75">
          <span className="flex items-center gap-2">
            <span className="inline-block size-1.5 rounded-full bg-primary" />
            LIVE OBSERVATION · {dateLabel} {weekday}
          </span>
          <span className="flex flex-wrap items-center gap-2 tracking-normal">
            {alerts.length > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-warning/40 bg-warning/12 px-2.5 py-1 text-[11px] font-medium text-warning">
                <ShieldAlert className="size-3.5" />
                官方预警 {alerts.length} 条
              </span>
            ) : null}
            <span
              className={cn(
                'rounded-full border px-2.5 py-1 text-[11px] font-medium',
                isStaleSnapshot
                  ? 'border-warning/40 bg-warning/10 text-warning'
                  : 'border-foreground/12 bg-background/22 text-foreground/80',
              )}
              title="统一快照每 15 分钟生成；周期内刷新直接读取本地缓存"
            >
              {isStaleSnapshot ? '旧周期快照' : '15 分钟快照'} · {snapshotClock}
            </span>
          </span>
        </div>

        <div className="mt-5 grid gap-7 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-end">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h1 className="text-2xl font-semibold tracking-wide sm:text-[30px]">{location.name}</h1>
              {location.admin1 ? <span className="text-sm text-foreground/68">{location.admin1}</span> : null}
            </div>

            <div className="mt-4 flex flex-wrap items-end gap-x-5 gap-y-3">
              <div className="font-display text-[102px] font-semibold leading-[0.8] tracking-[-0.02em] sm:text-[132px]">
                {roundTemperature(displayTemp)}
                <span className="ml-0.5 inline-block align-top text-[0.42em] leading-none">°</span>
              </div>
              <div className="min-w-0 pb-1.5 sm:pb-2.5">
                <div className="flex items-center gap-2.5">
                  <WeatherIcon
                    code={current.weather_code}
                    isDay={Boolean(current.is_day)}
                    className="size-9 sm:size-10"
                    strokeWidth={1.7}
                  />
                  <span className="text-2xl font-semibold sm:text-[28px]">{meta.label}</span>
                </div>
                <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-foreground/86">
                  <span>{secondaryTemp}</span>
                  {today ? (
                    <span>
                      · 今日 {roundTemperature(today.max)}° / {roundTemperature(today.min)}°
                    </span>
                  ) : null}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <TemperatureModeToggle compact />
                  <span className="text-[11px] text-foreground/62">
                    {tempMode === 'feels' ? '显示体感温度' : '显示气温'}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-7 max-w-[560px]">
              <div className="flex items-center justify-between text-[11px] text-foreground/72">
                <span className="flex items-center gap-1.5">
                  <Sunrise className="size-3.5" strokeWidth={1.8} />
                  日出 {sunrise}
                </span>
                <span className="font-display tracking-[0.16em] text-foreground/55">DAYLIGHT ARC</span>
                <span className="flex items-center gap-1.5">
                  日落 {sunset}
                  <Sunset className="size-3.5" strokeWidth={1.8} />
                </span>
              </div>
              <div className="relative mt-2.5 h-8" aria-hidden="true">
                <svg viewBox="0 0 560 32" preserveAspectRatio="none" className="h-full w-full overflow-visible">
                  <defs>
                    <linearGradient id="heroDaylight" x1="0" x2="1" y1="0" y2="0">
                      <stop offset="0%" stopColor="var(--chart-3)" stopOpacity="0.35" />
                      <stop offset="52%" stopColor="var(--chart-2)" stopOpacity="0.95" />
                      <stop offset="100%" stopColor="var(--chart-4)" stopOpacity="0.45" />
                    </linearGradient>
                  </defs>
                  <path d="M6 27 Q 280 -18 554 27" fill="none" stroke="currentColor" strokeOpacity="0.18" strokeWidth="1" strokeDasharray="3 5" />
                  <path
                    d="M6 27 Q 280 -18 554 27"
                    fill="none"
                    stroke="url(#heroDaylight)"
                    strokeWidth="1.5"
                    strokeDasharray="700"
                    strokeDashoffset={isDaylight ? 0 : 700}
                    pathLength={700}
                  />
                  {[0, 0.25, 0.5, 0.75, 1].map((tick) => (
                    <line key={tick} x1={6 + tick * 548} x2={6 + tick * 548} y1="27" y2="32" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1" />
                  ))}
                </svg>
                {hasArc ? (
                  <span
                    className="absolute top-1/2 flex size-3.5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-background bg-chart-2 shadow-[0_0_0_4px_color-mix(in_oklab,var(--chart-2)_18%,transparent)] transition-[left,opacity] duration-700"
                    style={{
                      left: `${daylightProgress * 100}%`,
                      top: `${isDaylight ? 42 - Math.sin(daylightProgress * Math.PI) * 24 : 80}%`,
                      opacity: isDaylight ? 1 : 0.45,
                    }}
                    title={isDaylight ? `白昼进度 ${Math.round(daylightProgress * 100)}%` : '当前处于夜间'}
                  />
                ) : null}
              </div>
            </div>
          </div>

          <div className="min-w-0">
            <div className="grid grid-cols-2 gap-2.5">
              {stats.map((stat) => {
                const Icon = stat.icon;
                return (
                  <div key={stat.label} className="hero-glass rounded-2xl px-3.5 py-3">
                    <p className="flex items-center gap-1.5 text-[11px] text-foreground/68">
                      <Icon className="size-3.5" strokeWidth={1.8} />
                      {stat.label}
                    </p>
                    <p className="tabular-nums mt-1.5 font-display text-[22px] font-medium leading-none tracking-wide">
                      {stat.value}
                    </p>
                  </div>
                );
              })}
            </div>
            <div className="hero-glass mt-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-2xl px-3.5 py-2.5 text-[11px] text-foreground/72">
              <span>
                {windDirectionLabel(current.wind_direction_10m)} · 阵风 {Math.round(current.wind_gusts_10m)} km/h
              </span>
              <span className="font-display tracking-[0.12em] text-foreground/55">
                {location.latitude.toFixed(2)}°N / {location.longitude.toFixed(2)}°E
              </span>
            </div>
            <p className="mt-2.5 text-[11px] leading-relaxed text-foreground/62">
              观测时间 {formatCityClock(nowEpoch, offset)} · {primarySource === 'qweather' ? '和风天气实况 / 预警 + Open-Meteo 时序' : 'Open-Meteo 综合模式（和风天气兼容降级）'}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}