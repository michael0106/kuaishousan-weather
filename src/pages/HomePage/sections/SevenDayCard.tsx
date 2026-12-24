import { useState } from 'react';
import { CalendarDays, ChevronDown, Droplets } from 'lucide-react';
import WeatherIcon from '@/components/WeatherIcon';
import { useWeather } from '@/context/weather-context';
import { getWeatherMeta, roundTemperature } from '@/lib/weather';
import { cn } from '@/lib/utils';
import WeeklyTrendChart from '@/pages/ForecastPage/sections/WeeklyTrendChart';

type WeekView = 'list' | 'trend';

export default function SevenDayCard() {
  const { daily, tempMode } = useWeather();
  const [openDate, setOpenDate] = useState<string | null>(null);
  const [view, setView] = useState<WeekView>('list');

  if (daily.length === 0) return null;

  const bounds = daily.map((day) => ({
    date: day.date,
    max: tempMode === 'feels' ? day.apparentMax : day.max,
    min: tempMode === 'feels' ? day.apparentMin : day.min,
    avg: tempMode === 'feels' ? day.apparentAvg : day.avg,
  }));
  const weekMin = Math.min(...bounds.map((day) => day.min));
  const weekMax = Math.max(...bounds.map((day) => day.max));
  const span = Math.max(1, weekMax - weekMin);

  return (
    <section className="sky-card flex h-full min-w-0 flex-col p-5 sm:p-6" aria-label="7 天天气预报">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-1.5 text-[12px] font-semibold text-muted-foreground">
          <CalendarDays className="size-3.5" strokeWidth={2} />
          7 天预报
          <span className="ml-1 font-normal text-muted-foreground">
            {tempMode === 'feels' ? '· 体感' : '· 气温'} {roundTemperature(weekMin)}°–{roundTemperature(weekMax)}°
          </span>
        </h2>

        <div className="apple-segmented" role="group" aria-label="7 天卡片视图">
          {(
            [
              { key: 'list', label: '列表' },
              { key: 'trend', label: '趋势' },
            ] as const
          ).map((option) => (
            <button
              key={option.key}
              type="button"
              aria-pressed={view === option.key}
              onClick={() => setView(option.key)}
              className="apple-segment px-3 py-1 text-[12px]"
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {view === 'trend' ? (
        <div className="mt-4 flex flex-1 flex-col justify-between gap-3">
          <div className="inset-tile min-w-0 p-3 sm:p-4">
            <WeeklyTrendChart daily={daily} tempMode={tempMode} />
          </div>
          <p className="text-[12px] leading-relaxed text-muted-foreground">
            {tempMode === 'feels' ? '体感温度' : '气温'}高低与均温趋势 · 点击右上角「列表」查看逐日温度范围与降水详情
          </p>
        </div>
      ) : (
        <div className="mt-3 flex-1">
          {daily.map((day, index) => {
            const meta = getWeatherMeta(day.weatherCode, true);
            const bound = bounds[index];
            const left = Math.max(0, ((bound.min - weekMin) / span) * 100);
            const width = Math.max(7, ((bound.max - bound.min) / span) * 100);
            const avgLeft = Math.max(0, Math.min(100, ((bound.avg - weekMin) / span) * 100));
            const isOpen = openDate === day.date;
            return (
              <div
                key={day.date}
                className="border-b border-[var(--separator)] last:border-b-0"
              >
                <button
                  type="button"
                  onClick={() => setOpenDate(isOpen ? null : day.date)}
                  aria-expanded={isOpen}
                  className="grid w-full grid-cols-[44px_26px_minmax(0,1fr)_58px] items-center gap-2 rounded-xl py-3.5 text-left transition-colors hover:bg-[var(--fill-1)] sm:grid-cols-[56px_32px_84px_minmax(0,1fr)_70px] sm:gap-3"
                >
                  <div className="min-w-0 pl-1">
                    <p className="text-[15px] font-medium leading-none text-foreground">{day.dayLabel}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">{day.dateLabel}</p>
                  </div>
                  <WeatherIcon
                    code={day.weatherCode}
                    isDay
                    colored
                    className="size-5 justify-self-center"
                    strokeWidth={1.8}
                  />
                  <p className="hidden truncate text-[13px] text-muted-foreground sm:block">{meta.label}</p>
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="w-7 shrink-0 text-right text-[14px] text-muted-foreground tabular-nums">
                      {roundTemperature(bound.min)}°
                    </span>
                    <div className="relative h-1.5 min-w-6 flex-1 rounded-full bg-[var(--fill-2)]">
                      <span
                        className="absolute inset-y-0 rounded-full bg-linear-to-r from-[#3b9dff] via-[#34c759] to-[#ff9f0a]"
                        style={{ left: `${left}%`, width: `${Math.min(width, 100 - left)}%` }}
                      />
                      <span
                        className="absolute top-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white ring-1 ring-black/20 dark:ring-black/50"
                        style={{ left: `${avgLeft}%` }}
                        aria-hidden="true"
                      />
                    </div>
                    <span className="w-7 shrink-0 text-[15px] font-semibold text-foreground tabular-nums">
                      {roundTemperature(bound.max)}°
                    </span>
                  </div>
                  <div className="flex items-center justify-end gap-1 pr-1 text-[12px] text-muted-foreground">
                    <Droplets className="size-3.5 shrink-0 text-accent-text" strokeWidth={2} />
                    <span className="tabular-nums">{day.precipitationProbability}%</span>
                    <ChevronDown
                      className={cn(
                        'ml-0.5 size-3.5 shrink-0 text-muted-foreground transition-transform duration-200',
                        isOpen && 'rotate-180',
                      )}
                      strokeWidth={2}
                    />
                  </div>
                </button>
                {isOpen ? (
                  <div className="inset-tile mb-3 grid grid-cols-2 gap-x-4 gap-y-1.5 px-3.5 py-3 text-[12px] text-muted-foreground sm:grid-cols-4">
                    <span>
                      均温 <span className="text-foreground">{roundTemperature(bound.avg)}°</span>
                    </span>
                    <span>
                      体感均值 <span className="text-foreground">{roundTemperature(day.apparentAvg)}°</span>
                    </span>
                    <span>
                      降水量 <span className="text-foreground">{day.precipitationSum.toFixed(1)} mm</span>
                    </span>
                    <span>
                      最大风 <span className="text-foreground">{Math.round(day.windMax)} km/h</span>
                    </span>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
