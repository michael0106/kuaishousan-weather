import { useState } from 'react';
import { Cloud, Droplets, Eye, Wind } from 'lucide-react';
import { useWeather } from '@/context/weather-context';
import { formatVisibility, getAqiInfo, windArrowRotation, windDirectionLabel } from '@/lib/weather';
import { cn } from '@/lib/utils';

type DetailKey = 'wind' | 'humidity' | 'air' | 'visibility';

function clampPercent(value: number): number {
  return Math.max(0, Math.min(100, value));
}

export default function DetailsRow() {
  const { forecast, air, daily, currentHourly } = useWeather();
  const [openKey, setOpenKey] = useState<DetailKey | null>(null);
  if (!forecast) return null;

  const current = forecast.current;
  const aqiInfo = air ? getAqiInfo(air.us_aqi, air.standard ?? 'us') : null;
  const today = daily[0];
  const humidity = clampPercent(current.relative_humidity_2m);
  const visibility = Math.max(0, currentHourly?.visibility ?? 10000);
  const visibilityKm = visibility / 1000;
  const aqiMarker = air ? clampPercent((air.us_aqi / 300) * 100) : 0;
  const visibilityMarker = clampPercent((visibility / 30000) * 100);
  const humidityCircumference = 2 * Math.PI * 22;
  const humidityDash = (humidity / 100) * humidityCircumference;

  const cardClass = (key: DetailKey) =>
    cn(
      'flex min-w-0 flex-col rounded-[22px] border bg-card p-4 text-left transition-colors hover:border-primary/30 sm:p-5',
      openKey === key ? 'border-primary/40' : 'border-border',
    );

  const toggle = (key: DetailKey) => setOpenKey((previous) => (previous === key ? null : key));

  return (
    <section aria-label="当前天气详情" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <button type="button" onClick={() => toggle('wind')} aria-expanded={openKey === 'wind'} className={cardClass('wind')}>
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Wind className="size-4 text-primary" strokeWidth={1.8} />
            风
          </p>
          <span className="font-display text-[10px] tracking-[0.16em] text-muted-foreground/70">WIND</span>
        </div>
        <div className="mt-3 flex items-end justify-between gap-2">
          <p className="tabular-nums min-w-0 font-display text-[34px] font-semibold leading-none tracking-wide">
            {Math.round(current.wind_speed_10m)}
            <span className="ml-1 text-xs font-medium text-muted-foreground">km/h</span>
          </p>
          <svg viewBox="0 0 64 64" className="size-14 shrink-0 text-primary" aria-hidden="true">
            <circle cx="32" cy="32" r="25" fill="none" stroke="currentColor" strokeOpacity="0.16" />
            <circle cx="32" cy="32" r="17" fill="none" stroke="currentColor" strokeOpacity="0.1" strokeDasharray="2 4" />
            {[0, 90, 180, 270].map((angle) => (
              <line
                key={angle}
                x1="32"
                y1="5"
                x2="32"
                y2="10"
                stroke="currentColor"
                strokeOpacity="0.45"
                strokeWidth="1.5"
                transform={`rotate(${angle} 32 32)`}
              />
            ))}
            <g transform={`rotate(${windArrowRotation(current.wind_direction_10m)} 32 32)`}>
              <path d="M32 12 L38 32 L32 28 L26 32 Z" fill="currentColor" />
              <line x1="32" y1="28" x2="32" y2="51" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.55" />
            </g>
            <circle cx="32" cy="32" r="2.4" fill="var(--card)" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          {windDirectionLabel(current.wind_direction_10m)} · 阵风 {Math.round(current.wind_gusts_10m)} km/h
        </p>
        {openKey === 'wind' ? (
          <p className="mt-2.5 border-t border-border/60 pt-2.5 text-[11px] leading-relaxed text-foreground/80">
            风向角 {Math.round(current.wind_direction_10m)}°，当前风速相当于 {Math.round(current.wind_speed_10m / 3.6)} m/s；阵风高于平均风时，骑行与高空作业请留意突发侧风。
          </p>
        ) : null}
      </button>

      <button
        type="button"
        onClick={() => toggle('humidity')}
        aria-expanded={openKey === 'humidity'}
        className={cardClass('humidity')}
      >
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Droplets className="size-4 text-chart-3" strokeWidth={1.8} />
            相对湿度
          </p>
          <span className="font-display text-[10px] tracking-[0.16em] text-muted-foreground/70">HUMIDITY</span>
        </div>
        <div className="mt-3 flex items-end justify-between gap-2">
          <p className="tabular-nums min-w-0 font-display text-[34px] font-semibold leading-none tracking-wide">
            {Math.round(current.relative_humidity_2m)}
            <span className="ml-0.5 text-base font-medium text-muted-foreground">%</span>
          </p>
          <svg viewBox="0 0 64 64" className="size-14 shrink-0 text-chart-3" aria-hidden="true">
            <circle cx="32" cy="32" r="22" fill="none" stroke="currentColor" strokeOpacity="0.14" strokeWidth="4" />
            <circle
              cx="32"
              cy="32"
              r="22"
              fill="none"
              stroke="currentColor"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={`${humidityDash} ${humidityCircumference}`}
              transform="rotate(-90 32 32)"
            />
            <text x="32" y="36" textAnchor="middle" fontSize="13" fontWeight="600" fill="currentColor">
              {Math.round(humidity)}%
            </text>
          </svg>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          {today ? `今日降水概率 ${today.precipitationProbability}%` : '近地面空气湿度'}
        </p>
        {openKey === 'humidity' ? (
          <p className="mt-2.5 border-t border-border/60 pt-2.5 text-[11px] leading-relaxed text-foreground/80">
            当前露点约为{' '}
            {Math.round(current.temperature_2m - (100 - current.relative_humidity_2m) / 5)}°，体感湿度对体感温度的影响已计入体感口径。
          </p>
        ) : null}
      </button>

      <button type="button" onClick={() => toggle('air')} aria-expanded={openKey === 'air'} className={cardClass('air')}>
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Cloud className="size-4 text-foreground/70" strokeWidth={1.8} />
            {air && aqiInfo ? '空气质量' : '总云量'}
          </p>
          <span className="font-display text-[10px] tracking-[0.16em] text-muted-foreground/70">AIR / CLOUD</span>
        </div>
        {air && aqiInfo ? (
          <>
            <div className="mt-3">
              <p className="tabular-nums font-display text-[34px] font-semibold leading-none tracking-wide">
                {Math.round(air.us_aqi)}
                <span className="ml-2 align-middle text-sm font-semibold" style={{ color: aqiInfo.color }}>
                  {aqiInfo.label}
                </span>
              </p>
              <div className="relative mt-3 h-1.5 w-full rounded-full bg-linear-to-r from-chart-5 via-chart-2 to-chart-4 opacity-75">
                <span
                  className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-background bg-foreground shadow"
                  style={{ left: `${aqiMarker}%` }}
                />
              </div>
              <div className="mt-1 flex justify-between text-[10px] text-muted-foreground/75">
                <span>0</span>
                <span>{air.standard === 'cn' ? '中国 AQI · 0–300' : 'US AQI · 0–300'}</span>
                <span>300+</span>
              </div>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              PM2.5 {Math.round(air.pm2_5)} μg/m³ · PM10 {Math.round(air.pm10)}
            </p>
            {openKey === 'air' ? (
              <p className="mt-2.5 border-t border-border/60 pt-2.5 text-[11px] leading-relaxed text-foreground/80">
                空气质量来自当前主数据源的近时次观测；敏感人群在轻度污染及以上时建议减少长时间户外运动。
              </p>
            ) : null}
          </>
        ) : (
          <>
            <p className="tabular-nums mt-3 font-display text-[34px] font-semibold leading-none tracking-wide">
              {Math.round(current.cloud_cover)}
              <span className="ml-0.5 text-base font-medium text-muted-foreground">%</span>
            </p>
            <div className="relative mt-3 h-1.5 w-full rounded-full bg-foreground/10">
              <span
                className="absolute inset-y-0 left-0 rounded-full bg-foreground/45"
                style={{ width: `${clampPercent(current.cloud_cover)}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">总云量 · 气压 {Math.round(current.pressure_msl)} hPa</p>
            {openKey === 'air' ? (
              <p className="mt-2.5 border-t border-border/60 pt-2.5 text-[11px] leading-relaxed text-foreground/80">
                空气质量接口本次未返回数据，已回退展示总云量与气压。
              </p>
            ) : null}
          </>
        )}
      </button>

      <button
        type="button"
        onClick={() => toggle('visibility')}
        aria-expanded={openKey === 'visibility'}
        className={cardClass('visibility')}
      >
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Eye className="size-4 text-chart-5" strokeWidth={1.8} />
            能见度
          </p>
          <span className="font-display text-[10px] tracking-[0.16em] text-muted-foreground/70">VISIBILITY</span>
        </div>
        <p className="tabular-nums mt-3 font-display text-[34px] font-semibold leading-none tracking-wide">
          {formatVisibility(visibility)}
        </p>
        <div className="mt-3">
          <div className="relative h-1.5 w-full rounded-full bg-foreground/10">
            <span
              className="absolute inset-y-0 left-0 rounded-full bg-chart-5/80"
              style={{ width: `${visibilityMarker}%` }}
            />
            <span
              className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-background bg-foreground"
              style={{ left: `${visibilityMarker}%` }}
            />
          </div>
          <div className="mt-1 flex justify-between text-[10px] text-muted-foreground/75">
            <span>0</span>
            <span>15 km</span>
            <span>30 km+</span>
          </div>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          云量 {Math.round(current.cloud_cover)}% · 气压 {Math.round(current.pressure_msl)} hPa
        </p>
        {openKey === 'visibility' ? (
          <p className="mt-2.5 border-t border-border/60 pt-2.5 text-[11px] leading-relaxed text-foreground/80">
            当前能见度约 {visibilityKm.toFixed(1)} km；雾、霾或强降水时能见度会明显下降，驾驶请降低车速并保持车距。
          </p>
        ) : null}
      </button>
    </section>
  );
}