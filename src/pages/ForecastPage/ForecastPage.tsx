import { useEffect, useRef, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { MapPin } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import DataSourceFooter from '@/components/DataSourceFooter';
import ErrorView from '@/components/ErrorView';
import LoadingView from '@/components/LoadingView';
import TemperatureModeToggle from '@/components/TemperatureModeToggle';
import { useWeather } from '@/context/weather-context';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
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

// Scrolls only the tab strip horizontally; never moves the document/page vertically.
function scrollTabInsideStrip(item: HTMLElement | null, reducedMotion: boolean) {
  if (!item) return;
  const scroller = item.parentElement;
  if (!scroller) return;
  const scrollerRect = scroller.getBoundingClientRect();
  const itemRect = item.getBoundingClientRect();
  const padding = 12;
  let nextLeft = scroller.scrollLeft;
  if (itemRect.left < scrollerRect.left + padding) {
    nextLeft -= scrollerRect.left + padding - itemRect.left;
  } else if (itemRect.right > scrollerRect.right - padding) {
    nextLeft += itemRect.right - (scrollerRect.right - padding);
  } else {
    return;
  }
  scroller.scrollTo({
    left: Math.max(0, nextLeft),
    behavior: reducedMotion ? 'auto' : 'smooth',
  });
}

export default function ForecastPage() {
  const { loading, error, forecast, location, retry, snapshot, cycle, refreshing } = useWeather();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabListRef = useRef<HTMLDivElement | null>(null);
  const reducedMotion = usePrefersReducedMotion();
  const rawRange = searchParams.get('range');
  const range: ForecastRange = isForecastRange(rawRange) ? rawRange : '24';

  useEffect(() => {
    const scroller = tabListRef.current;
    if (!scroller) return;
    const frame = window.requestAnimationFrame(() => {
      const activeTab = scroller.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
      scrollTabInsideStrip(activeTab, reducedMotion);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [range, reducedMotion]);

  function setRange(next: ForecastRange) {
    if (next === range) return;
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('range', next);
    setSearchParams(nextParams, { replace: true });
  }

  // Selection by activation (URL search params change) + roving tabindex, without limited-availability focusgroup.
  function handleTabListKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const scroller = tabListRef.current;
    if (!scroller) return;
    const tabs = Array.from(scroller.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    if (tabs.length === 0) return;
    const currentIndex = tabs.indexOf(document.activeElement as HTMLButtonElement);
    let nextIndex = currentIndex < 0 ? 0 : currentIndex;
    if (event.key === 'ArrowRight') nextIndex = (nextIndex + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') nextIndex = (nextIndex - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = tabs.length - 1;
    event.preventDefault();
    const nextTab = tabs[nextIndex];
    nextTab.focus();
    scrollTabInsideStrip(nextTab, reducedMotion);
  }

  if (loading && !forecast) return <LoadingView />;
  if (error && !forecast) return <ErrorView message={error} onRetry={retry} />;
  if (!forecast) return null;

  const snapshotClock = formatLocalClock(snapshot?.generatedAt ?? cycle.cycleStart);
  const activeOption = RANGE_OPTIONS.find((option) => option.value === range) ?? RANGE_OPTIONS[1];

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
            title="统一快照每 15 分钟生成；后台期间静默，回到页面自动补齐"
          >
            {snapshotClock} 快照{refreshing ? ' · 同步中' : ''}
          </span>
          <TemperatureModeToggle />
        </div>
      </div>

      <div className="min-w-0">
        <div className="rounded-full focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring sm:w-fit">
          <div
            ref={tabListRef}
            role="tablist"
            aria-label="预报时间范围"
            onKeyDown={handleTabListKeyDown}
            className="rail-scroller flex w-full items-center gap-1 overflow-x-auto rounded-full border border-border/80 bg-card/70 p-1 sm:w-fit"
          >
            {RANGE_OPTIONS.map((option) => {
              const active = range === option.value;
              return (
                <button
                  key={option.value}
                  id={`forecast-tab-${option.value}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  tabIndex={active ? 0 : -1}
                  onClick={() => setRange(option.value)}
                  className={cn(
                    'flex min-h-11 shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-xs font-medium transition-colors sm:min-h-10 sm:px-4 sm:text-sm',
                    active
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                  )}
                >
                  <span>{option.label}</span>
                  <span
                    className={cn(
                      'hidden text-[10px] font-normal sm:inline',
                      active ? 'text-primary-foreground/80' : 'text-muted-foreground',
                    )}
                  >
                    {option.hint}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
        <p className="mt-2 px-1 text-[11px] text-muted-foreground">
          当前视图：{activeOption.label} · {activeOption.hint}
          <span className="mx-1.5 text-muted-foreground/50">/</span>
          方向键移动焦点，Enter 或点击切换，地址栏保留当前视图。
        </p>
      </div>

      <div
        role="tabpanel"
        id={`forecast-panel-${range}`}
        aria-labelledby={`forecast-tab-${range}`}
        className="min-w-0"
      >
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
