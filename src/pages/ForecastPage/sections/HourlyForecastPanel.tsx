import { useMemo, useState } from 'react';
import { ChevronDown, CloudRain, Flame, Thermometer, Wind } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import HourlyTrendChart from '@/pages/ForecastPage/sections/HourlyTrendChart';
import WeatherIcon from '@/components/WeatherIcon';
import { useWeather } from '@/context/weather-context';
import { useChartPalette } from '@/lib/chart-colors';
import { formatVisibility, getWeatherMeta, roundTemperature, windDirectionLabel } from '@/lib/weather';
import { cn } from '@/lib/utils';
import type { IHourlyPoint } from '@/types/weather';

interface IHourlyForecastPanelProps {
  range: 24 | 48;
}

function groupByDay(points: IHourlyPoint[]): Array<{ dayKey: string; label: string; items: IHourlyPoint[] }> {
  const groups: Array<{ dayKey: string; label: string; items: IHourlyPoint[] }> = [];
  const seen = new Map<string, number>();
  for (const point of points) {
    const key = point.dayLabel || point.time.slice(0, 10);
    const idx = seen.get(key);
    if (idx === undefined) {
      seen.set(key, groups.length);
      groups.push({ dayKey: key, label: point.dayLabel, items: [point] });
    } else {
      groups[idx].items.push(point);
    }
  }
  return groups;
}

export default function HourlyForecastPanel({ range }: IHourlyForecastPanelProps) {
  const { forecast, hourly, consensus, tempMode, location, primarySource } = useWeather();
  const [showConsensus, setShowConsensus] = useState(true);
  const [openHour, setOpenHour] = useState<string | null>(null);
  const palette = useChartPalette();

  const points = useMemo(() => hourly.slice(0, range), [hourly, range]);
  const groups = useMemo(() => groupByDay(points), [points]);

  if (!forecast || points.length === 0) return null;

  const temps = points.map((point) => (tempMode === 'feels' ? point.apparentTemperature : point.temperature));
  const feels = points.map((point) => point.apparentTemperature);
  const rangeMax = Math.max(...temps);
  const rangeMin = Math.min(...temps);
  const meanTemp = temps.reduce((sum, value) => sum + value, 0) / temps.length;
  const feelsMax = Math.max(...feels);
  const feelsMin = Math.min(...feels);
  const meanFeels = feels.reduce((sum, value) => sum + value, 0) / feels.length;
  const maxPrecip = points.reduce(
    (best, point) => (point.precipitation > best.precipitation ? point : best),
    points[0],
  );
  const maxProb = points.reduce(
    (best, point) => (point.probability > best.probability ? point : best),
    points[0],
  );
  const maxWind = points.reduce(
    (best, point) => (point.windSpeed > best.windSpeed ? point : best),
    points[0],
  );

  return (
    <section className="sky-card p-5 sm:p-6 lg:p-7" aria-label={`${range} 小时趋势预报`}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-[22px] font-semibold leading-tight tracking-[-0.02em] text-foreground sm:text-[26px]">
            未来 {range} 小时趋势
          </h2>
          <p className="mt-1.5 text-[14px] text-muted-foreground">
            {location.name} · 当前口径：{tempMode === 'feels' ? '体感温度' : '气温'} · 逐小时数据与共识对齐
          </p>
        </div>

        <div className="flex items-center gap-2.5 rounded-full bg-[var(--fill-1)] py-1.5 pl-3.5 pr-2">
          <Switch
            id={`consensus-switch-${range}`}
            checked={showConsensus}
            onCheckedChange={setShowConsensus}
            aria-label="独立共识"
          />
          <label
            htmlFor={`consensus-switch-${range}`}
            className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-foreground select-none"
          >
            独立共识
            {showConsensus ? (
              <span
                className="inline-block w-4 border-t-2 border-dashed"
                style={{ borderColor: palette.chart2 }}
                aria-hidden="true"
              />
            ) : null}
          </label>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="inset-tile p-3.5 sm:p-4">
          <p className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
            <Thermometer className="size-3.5 text-accent-text" strokeWidth={2} />
            {tempMode === 'feels' ? '体感最高' : '最高气温'}
          </p>
          <p className="mt-2 text-[24px] font-semibold leading-none text-foreground tabular-nums">
            {roundTemperature(rangeMax)}°
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            体感 {roundTemperature(feelsMax)}°
          </p>
        </div>
        <div className="inset-tile p-3.5 sm:p-4">
          <p className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
            <Thermometer className="size-3.5 text-chart-3" strokeWidth={2} />
            {tempMode === 'feels' ? '体感最低' : '最低气温'}
          </p>
          <p className="mt-2 text-[24px] font-semibold leading-none text-foreground tabular-nums">
            {roundTemperature(rangeMin)}°
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            体感 {roundTemperature(feelsMin)}°
          </p>
        </div>
        <div className="inset-tile p-3.5 sm:p-4">
          <p className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
            <Flame className="size-3.5 text-chart-2" strokeWidth={2} />
            平均温度
          </p>
          <p className="mt-2 text-[24px] font-semibold leading-none text-foreground tabular-nums">
            {roundTemperature(meanTemp)}°
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">体感均温 {roundTemperature(meanFeels)}°</p>
        </div>
        <div className="inset-tile p-3.5 sm:p-4">
          <p className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
            <CloudRain className="size-3.5 text-accent-text" strokeWidth={2} />
            降水与风峰值
          </p>
          <p className="mt-2 text-[24px] font-semibold leading-none text-foreground tabular-nums">
            {maxProb.probability}%
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            最大降水 {maxPrecip.precipitation.toFixed(1)} mm · 最大风 {Math.round(maxWind.windSpeed)} km/h
          </p>
        </div>
      </div>

      <div className="inset-tile mt-4 min-w-0 overflow-hidden p-3 sm:p-4">
        <HourlyTrendChart points={points} tempMode={tempMode} consensus={consensus} showConsensus={showConsensus} />
      </div>

      <div className="mt-5 space-y-3">
        <div className="flex items-center justify-between px-1 text-[12px] text-muted-foreground">
          <span>逐小时明细 · 点击行展开完整要素</span>
          <span className="hidden items-center gap-1 sm:inline-flex">
            <Wind className="size-3.5" /> 风速 · 降水 · 体感
          </span>
        </div>

        <div className="space-y-4">
          {groups.map((group) => (
            <div key={group.dayKey} className="apple-list-group">
              <div className="flex items-center justify-between border-b border-[var(--separator)] bg-[var(--fill-1)] px-4 py-2 text-[12px] font-medium text-muted-foreground">
                <span>{group.label}</span>
                <span className="tabular-nums">
                  最高 {roundTemperature(Math.max(...group.items.map((p) => (tempMode === 'feels' ? p.apparentTemperature : p.temperature))))}°
                </span>
              </div>
              {group.items.map((point) => {
                const meta = getWeatherMeta(point.weatherCode, point.isDay);
                const isOpen = openHour === point.time;
                const value = tempMode === 'feels' ? point.apparentTemperature : point.temperature;
                const tempSpan = Math.max(1, rangeMax - rangeMin);
                const dotPct = Math.min(98, Math.max(2, ((value - rangeMin) / tempSpan) * 100));
                return (
                  <div key={point.time} className="border-b border-[var(--separator)] last:border-b-0">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenHour(isOpen ? null : point.time)}
                      className="grid w-full grid-cols-[56px_minmax(0,1fr)_60px] items-center gap-2 px-4 py-3 text-left transition-colors hover:bg-[var(--fill-1)] sm:grid-cols-[68px_150px_minmax(0,1fr)_104px_60px] sm:gap-3"
                    >
                      <span className="text-[14px] font-medium text-foreground tabular-nums">
                        {point.hourLabel}
                      </span>
                      <span className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
                        <WeatherIcon code={point.weatherCode} isDay={point.isDay} colored className="size-4 shrink-0" />
                        <span className="truncate font-medium text-foreground">{meta.label}</span>
                      </span>
                      <span className="hidden min-w-0 sm:block" aria-hidden="true">
                        <span className="relative block h-1.5 w-full max-w-[140px] rounded-full bg-[var(--fill-2)]">
                          <span
                            className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--accent-fill)] ring-2 ring-[var(--card)]"
                            style={{ left: `${dotPct}%` }}
                          />
                        </span>
                      </span>
                      <span className="hidden text-right text-[12px] text-muted-foreground tabular-nums sm:block">
                        {Math.round(point.windSpeed)} km/h · {point.probability}%
                      </span>
                      <span className="flex items-center justify-end gap-1 text-[17px] font-semibold text-foreground tabular-nums">
                        {roundTemperature(value)}°
                        <ChevronDown
                          className={cn('size-3.5 text-muted-foreground transition-transform duration-200', isOpen && 'rotate-180')}
                        />
                      </span>
                    </button>
                    {isOpen ? (
                      <div className="bg-[var(--fill-1)] px-4 py-3 text-[12px] text-muted-foreground">
                        <p>
                          体感 <span className="text-foreground">{roundTemperature(point.apparentTemperature)}°</span>
                          {' '}· 降水 <span className="text-foreground">{point.precipitation.toFixed(1)} mm</span>
                          {' '}· 降水概率 <span className="text-foreground">{point.probability}%</span>
                          {' '}· 湿度 <span className="text-foreground">{point.humidity}%</span>
                          {' '}· 风 <span className="text-foreground">{windDirectionLabel(point.windDirection)} {Math.round(point.windSpeed)} km/h</span>
                          {' '}· 能见度 <span className="text-foreground">{formatVisibility(point.visibility)}</span>
                        </p>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <p className="mt-4 text-[12px] text-muted-foreground">
        数据源：{primarySource === 'qweather' ? '和风天气（小时预报）+ Open-Meteo 多模式交叉校验' : 'Open-Meteo 多模式融合'} · 独立共识来自多数值模式平均
      </p>
    </section>
  );
}
