import { MapPin } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import DataSourceFooter from '@/components/DataSourceFooter';
import ErrorView from '@/components/ErrorView';
import LoadingView from '@/components/LoadingView';
import TemperatureModeToggle from '@/components/TemperatureModeToggle';
import { useWeather } from '@/context/weather-context';
import { formatLocalClock } from '@/lib/cycle';
import { cn } from '@/lib/utils';
import HourlyForecastPanel from '@/pages/ForecastPage/sections/HourlyForecastPanel';
import PrecipDetailPanel from '@/pages/ForecastPage/sections/PrecipDetailPanel';
import WeeklyForecastPanel from '@/pages/ForecastPage/sections/WeeklyForecastPanel';
import SevenDayCard from '@/pages/HomePage/sections/SevenDayCard';

type ForecastRange = '120' | '24' | '48' | '7d';

const RANGE_OPTIONS: Array<{ value: ForecastRange; label: string; hint: string }> = [
  { value: '120', label: '120 分钟', hint: '分钟级降水' },
  { value: '24', label: '24 小时', hint: '逐时趋势' },
  { value: '48', label: '48 小时', hint: '逐时趋势' },
  { value: '7d', label: '7 天', hint: '逐日趋势' },
];

function isForecastRange(value: string | null): value is ForecastRange {
  return value === '120' || value === '24' || value === '48' || value === '7d';
}

export default function ForecastPage() {
  const { loading, error, forecast, location, retry, snapshot, cycle, refreshing } = useWeather();
  const [searchParams, setSearchParams] = useSearchParams();

  if (loading && !forecast) return <LoadingView />;
  if (error && !forecast) return <ErrorView message={error} onRetry={retry} />;
  if (!forecast) return null;

  const rawRange = searchParams.get('range');
  const range: ForecastRange = isForecastRange(rawRange) ? rawRange : '24';
  const snapshotClock = formatLocalClock(snapshot?.generatedAt ?? cycle.cycleStart);
  const activeOption = RANGE_OPTIONS.find((option) => option.value === range) ?? RANGE_OPTIONS[1];

  function setRange(next: ForecastRange) {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('range', next);
    setSearchParams(nextParams, { replace: true });
  }

  return (
    <main className="min-w-0 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="font-display text-[11px] font-semibold tracking-[0.22em] text-primary">FORECAST DESK</p>
          <h1 className="mt-1 text-2xl font-semibold sm:text-[28px]">分时预报</h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            120 分钟、24 小时、48 小时与 7 天共用同一份 15 分钟快照；温度口径在全局同步。
          </p>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1.5 rounded-full border border-border bg-card/70 px-3 py-1.5 text-foreground/85">
            <MapPin className="size-3.5 text-primary" />
            {location.name}
          </span>
          <span
            className="rounded-full border border-border bg-card/70 px-3 py-1.5"
            title="统一快照每 15 分钟生成；周期内刷新直接读取本地缓存"
          >
            {snapshotClock} 快照{refreshing ? ' · 更新中' : ''}
          </span>
          <TemperatureModeToggle />
        </div>
      </div>

      <div className="min-w-0">
        <div
          role="tablist"
          aria-label="预报时间范围"
          className="no-scrollbar flex w-full items-center gap-1 overflow-x-auto rounded-full border border-border/80 bg-card/70 p-1 sm:w-fit"
        >
          {RANGE_OPTIONS.map((option) => {
            const active = range === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setRange(option.value)}
                className={cn(
                  'flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-xs font-medium transition-colors sm:px-4 sm:text-sm',
                  active
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                )}
              >
                <span>{option.label}</span>
                <span className={cn('hidden text-[10px] font-normal sm:inline', active ? 'text-primary-foreground/70' : 'text-muted-foreground/70')}>
                  {option.hint}
                </span>
              </button>
            );
          })}
        </div>
        <p className="mt-2 px-1 text-[11px] text-muted-foreground">
          当前视图：{activeOption.label} · {activeOption.hint}
          <span className="mx-1.5 text-muted-foreground/50">/</span>
          切换范围会更新地址栏，刷新或分享后仍保留当前视图。
        </p>
      </div>

      <div role="tabpanel" aria-label={`${activeOption.label}预报`} className="min-w-0">
        {range === '120' ? <PrecipDetailPanel /> : null}
        {range === '24' ? <HourlyForecastPanel range={24} /> : null}
        {range === '48' ? <HourlyForecastPanel range={48} /> : null}
        {range === '7d' ? (
          <div className="min-w-0 space-y-5">
            <WeeklyForecastPanel />
            <SevenDayCard />
          </div>
        ) : null}
      </div>

      <DataSourceFooter />
    </main>
  );
}