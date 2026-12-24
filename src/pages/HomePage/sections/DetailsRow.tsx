import { useState } from 'react';
import { ChevronDown, Cloud, Droplets, Eye, Wind } from 'lucide-react';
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
      'sky-card sky-card-interactive flex min-w-0 flex-col p-4 text-left sm:p-5',
      'focus-visible:outline-2 focus-visible:outline-[var(--accent)]',
      openKey === key && 'ring-2 ring-[var(--accent)]/30',
    );

  const toggle = (key: DetailKey) => setOpenKey((previous) => (previous === key ? null : key));

  return (
    <section aria-label="当前天气详情" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <button type="button" onClick={() => toggle('wind')} aria-expanded={openKey === 'wind'} className={cardClass('wind')}>
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-[12px] font-semibold text-muted-foreground">
            <Wind className="size-3.5" strokeWidth={2} />
            风
          </p>
          <ChevronDown
            className={cn('size-3.5 text-muted-foreground transition-transform duration-200', openKey === 'wind' && 'rotate-180')}
            strokeWidth={2}
          />
        </div>
        <div className="mt-3 flex items-end justify-between gap-2">
          <p className="min-w-0 text-[32px] font-semibold leading-none tracking-[-0.03em] text-foreground tabular-nums sm:text-[36px]">
            {Math.round(current.wind_speed_10m)}
            <span className="ml-1 text-[13px] font-medium text-muted-foreground">km/h</span>
          </p>
          <svg viewBox="0 0 64 64" className="size-14 shrink-0 text-accent-text" aria-hidden="true">
            <circle cx="32" cy="32" r="25" fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1.5" />
            {[0, 90, 180, 270].map((angle) => (
              <line
                key={angle}
                x1="32"
                y1="6"
                x2="32"
                y2="11"
                stroke="currentColor"
                strokeOpacity="0.45"
                strokeWidth="1.5"
                transform={`rotate(${angle} 32 32)`}
              />
            ))}
            <g transform={`rotate(${windArrowRotation(current.wind_direction_10m)} 32 32)`}>
              <path d="M32 13 L38 33 L32 29 L26 33 Z" fill="currentColor" />
              <line x1="32" y1="29" x2="32" y2="50" stroke="currentColor" strokeWidth="2" strokeOpacity="0.7" strokeLinecap="round" />
            </g>
          </svg>
        </div>
        <p className="mt-2.5 text-[12px] text-muted-foreground">
          {windDirectionLabel(current.wind_direction_10m)} · 阵风 {Math.round(current.wind_gusts_10m)} km/h
        </p>
        {openKey === 'wind' ? (
          <p className="mt-3 border-t border-[var(--separator)] pt-2.5 text-[12px] leading-relaxed text-muted-foreground">
            风向角 {Math.round(current.wind_direction_10m)}°，约合 {Math.round(current.wind_speed_10m / 3.6)} m/s；阵风偏高时骑行请留意侧风。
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
          <p className="flex items-center gap-1.5 text-[12px] font-semibold text-muted-foreground">
            <Droplets className="size-3.5" strokeWidth={2} />
            相对湿度
          </p>
          <ChevronDown
            className={cn('size-3.5 text-muted-foreground transition-transform duration-200', openKey === 'humidity' && 'rotate-180')}
            strokeWidth={2}
          />
        </div>
        <div className="mt-3 flex items-end justify-between gap-2">
          <p className="min-w-0 text-[32px] font-semibold leading-none tracking-[-0.03em] text-foreground tabular-nums sm:text-[36px]">
            {Math.round(current.relative_humidity_2m)}
            <span className="ml-0.5 text-[18px] font-medium text-muted-foreground">%</span>
          </p>
          <svg viewBox="0 0 64 64" className="size-14 shrink-0" aria-hidden="true">
            <circle cx="32" cy="32" r="22" fill="none" stroke="var(--fill-2)" strokeWidth="5" />
            <circle
              cx="32"
              cy="32"
              r="22"
              fill="none"
              stroke="var(--accent-fill)"
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={`${humidityDash} ${humidityCircumference}`}
              transform="rotate(-90 32 32)"
            />
            <text x="32" y="36" textAnchor="middle" fontSize="13" fontWeight="600" fill="currentColor" className="text-foreground">
              {Math.round(humidity)}%
            </text>
          </svg>
        </div>
        <p className="mt-2.5 text-[12px] text-muted-foreground">
          {today ? `今日降水概率 ${today.precipitationProbability}%` : '近地面空气湿度'}
        </p>
        {openKey === 'humidity' ? (
          <p className="mt-3 border-t border-[var(--separator)] pt-2.5 text-[12px] leading-relaxed text-muted-foreground">
            当前露点约为 {Math.round(current.temperature_2m - (100 - current.relative_humidity_2m) / 5)}°，湿度变化已计入体感温度。
          </p>
        ) : null}
      </button>

      <button type="button" onClick={() => toggle('air')} aria-expanded={openKey === 'air'} className={cardClass('air')}>
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-[12px] font-semibold text-muted-foreground">
            <Cloud className="size-3.5" strokeWidth={2} />
            {air && aqiInfo ? '空气质量' : '总云量'}
          </p>
          <ChevronDown
            className={cn('size-3.5 text-muted-foreground transition-transform duration-200', openKey === 'air' && 'rotate-180')}
            strokeWidth={2}
          />
        </div>
        {air && aqiInfo ? (
          <>
            <div className="mt-3">
              <p className="text-[32px] font-semibold leading-none tracking-[-0.03em] text-foreground tabular-nums sm:text-[36px]">
                {Math.round(air.us_aqi)}
                <span className="ml-2 align-middle text-[15px] font-semibold" style={{ color: aqiInfo.color }}>
                  {aqiInfo.label}
                </span>
              </p>
              <div className="relative mt-3.5 h-1.5 w-full rounded-full bg-linear-to-r from-[#30d158] via-[#ffd60a] to-[#ff453a]">
                <span
                  className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white ring-2 ring-black/15"
                  style={{ left: `${aqiMarker}%` }}
                />
              </div>
              <div className="mt-1.5 flex justify-between text-[11px] text-muted-foreground">
                <span>0</span>
                <span>{air.standard === 'cn' ? '中国 AQI' : 'US AQI'}</span>
                <span>300</span>
              </div>
            </div>
            <p className="mt-2 text-[12px] text-muted-foreground">
              PM2.5 {Math.round(air.pm2_5)} · PM10 {Math.round(air.pm10)}
            </p>
            {openKey === 'air' ? (
              <p className="mt-3 border-t border-[var(--separator)] pt-2.5 text-[12px] leading-relaxed text-muted-foreground">
                轻度污染及以上时，敏感人群建议减少长时间户外运动。
              </p>
            ) : null}
          </>
        ) : (
          <>
            <p className="mt-3 text-[32px] font-semibold leading-none tracking-[-0.03em] text-foreground tabular-nums sm:text-[36px]">
              {Math.round(current.cloud_cover)}
              <span className="ml-0.5 text-[18px] font-medium text-muted-foreground">%</span>
            </p>
            <div className="relative mt-3.5 h-1.5 w-full rounded-full bg-[var(--fill-2)]">
              <span
                className="absolute inset-y-0 left-0 rounded-full bg-[var(--accent-fill)]"
                style={{ width: `${clampPercent(current.cloud_cover)}%` }}
              />
            </div>
            <p className="mt-2 text-[12px] text-muted-foreground">总云量 · 气压 {Math.round(current.pressure_msl)} hPa</p>
            {openKey === 'air' ? (
              <p className="mt-3 border-t border-[var(--separator)] pt-2.5 text-[12px] leading-relaxed text-muted-foreground">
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
          <p className="flex items-center gap-1.5 text-[12px] font-semibold text-muted-foreground">
            <Eye className="size-3.5" strokeWidth={2} />
            能见度
          </p>
          <ChevronDown
            className={cn('size-3.5 text-muted-foreground transition-transform duration-200', openKey === 'visibility' && 'rotate-180')}
            strokeWidth={2}
          />
        </div>
        <p className="mt-3 text-[32px] font-semibold leading-none tracking-[-0.03em] text-foreground tabular-nums sm:text-[36px]">
          {formatVisibility(visibility)}
        </p>
        <div className="mt-3.5">
          <div className="relative h-1.5 w-full rounded-full bg-[var(--fill-2)]">
            <span
              className="absolute inset-y-0 left-0 rounded-full bg-[var(--accent-fill)]"
              style={{ width: `${visibilityMarker}%` }}
            />
          </div>
          <div className="mt-1.5 flex justify-between text-[11px] text-muted-foreground">
            <span>0</span>
            <span>15 km</span>
            <span>30 km+</span>
          </div>
        </div>
        <p className="mt-2 text-[12px] text-muted-foreground">气压 {Math.round(current.pressure_msl)} hPa</p>
        {openKey === 'visibility' ? (
          <p className="mt-3 border-t border-[var(--separator)] pt-2.5 text-[12px] leading-relaxed text-muted-foreground">
            当前能见度约 {visibilityKm.toFixed(1)} km；雾、霾或强降水时请降低车速并保持车距。
          </p>
        ) : null}
      </button>
    </section>
  );
}
