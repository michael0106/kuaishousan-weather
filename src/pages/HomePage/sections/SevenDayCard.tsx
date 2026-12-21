import { useState } from 'react';
import { ChevronDown, Droplets } from 'lucide-react';
import WeatherIcon from '@/components/WeatherIcon';
import { useWeather } from '@/context/weather-context';
import { getWeatherMeta, roundTemperature } from '@/lib/weather';
import { cn } from '@/lib/utils';

export default function SevenDayCard() {
  const { daily, tempMode } = useWeather();
  const [openDate, setOpenDate] = useState<string | null>(null);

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
    <section className="flex h-full min-w-0 flex-col rounded-[24px] border border-border bg-card p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-display text-[11px] font-semibold tracking-[0.22em] text-muted-foreground">OUTLOOK</p>
          <h2 className="mt-1 text-lg font-semibold sm:text-xl">7 天预报</h2>
        </div>
        <div className="text-right">
          <span className="font-display text-xs tracking-[0.12em] text-muted-foreground">
            {roundTemperature(weekMin)}° — {roundTemperature(weekMax)}°
          </span>
          <p className="mt-1 text-[10px] text-muted-foreground/80">
            {tempMode === 'feels' ? '体感范围' : '气温范围'} · 白点为当日均温
          </p>
        </div>
      </div>

      <div className="mt-3 flex-1">
        {daily.map((day, index) => {
          const meta = getWeatherMeta(day.weatherCode, true);
          const bound = bounds[index];
          const left = Math.max(0, ((bound.min - weekMin) / span) * 100);
          const width = Math.max(7, ((bound.max - bound.min) / span) * 100);
          const avgLeft = Math.max(0, Math.min(100, ((bound.avg - weekMin) / span) * 100));
          const isOpen = openDate === day.date;
          return (
            <div key={day.date} className="border-b border-border/55 last:border-b-0">
              <button
                type="button"
                onClick={() => setOpenDate(isOpen ? null : day.date)}
                aria-expanded={isOpen}
                className="grid w-full grid-cols-[44px_24px_minmax(0,1fr)_54px] items-center gap-2.5 py-3 text-left transition-colors sm:grid-cols-[56px_32px_92px_minmax(0,1fr)_62px] sm:gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium leading-none">{day.dayLabel}</p>
                  <p className="mt-1.5 font-display text-[11px] tracking-wider text-muted-foreground">{day.dateLabel}</p>
                </div>
                <WeatherIcon
                  code={day.weatherCode}
                  isDay
                  className="size-5 justify-self-center text-foreground/85"
                  strokeWidth={1.7}
                />
                <p className="hidden truncate text-sm text-foreground/80 sm:block">{meta.label}</p>
                <div className="flex min-w-0 items-center gap-2">
                  <span className="w-7 shrink-0 text-right font-display text-sm text-muted-foreground">
                    {roundTemperature(bound.min)}°
                  </span>
                  <div className="relative h-1.5 min-w-6 flex-1 rounded-full bg-foreground/8">
                    <span
                      className="absolute inset-y-0 rounded-full bg-linear-to-r from-chart-3 to-chart-2"
                      style={{ left: `${left}%`, width: `${Math.min(width, 100 - left)}%` }}
                    />
                    <span
                      className="absolute top-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-card bg-foreground"
                      style={{ left: `${avgLeft}%` }}
                    />
                  </div>
                  <span className="w-7 shrink-0 font-display text-base font-semibold">
                    {roundTemperature(bound.max)}°
                  </span>
                </div>
                <div className="flex items-center justify-end gap-1 text-xs text-muted-foreground">
                  <Droplets className="size-3.5 shrink-0" strokeWidth={1.8} />
                  <span className="font-display text-sm tracking-wide">{day.precipitationProbability}%</span>
                  <ChevronDown
                    className={cn('ml-0.5 size-3.5 shrink-0 text-muted-foreground/60 transition-transform', isOpen && 'rotate-180')}
                  />
                </div>
              </button>
              {isOpen ? (
                <div className="mb-3 grid grid-cols-2 gap-x-4 gap-y-1 rounded-xl bg-secondary/40 px-3 py-2.5 text-[11px] text-muted-foreground sm:grid-cols-4">
                  <span>均温 {roundTemperature(bound.avg)}°</span>
                  <span>体感均值 {roundTemperature(day.apparentAvg)}°</span>
                  <span>降水量 {day.precipitationSum.toFixed(1)} mm</span>
                  <span>最大风 {Math.round(day.windMax)} km/h</span>
                  <span className="col-span-2 sm:col-span-4">天气：{meta.label} · 点击日期行可收起</span>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}