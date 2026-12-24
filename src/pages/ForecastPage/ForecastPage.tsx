import { useRef, useState, type KeyboardEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CloudSun, MapPin, Radar } from 'lucide-react';
import TemperatureModeToggle from '@/components/TemperatureModeToggle';
import { useWeather } from '@/context/weather-context';
import { cn } from '@/lib/utils';
import HourlyForecastPanel from '@/pages/ForecastPage/sections/HourlyForecastPanel';
import PrecipDetailPanel from '@/pages/ForecastPage/sections/PrecipDetailPanel';
import WeeklyForecastPanel from '@/pages/ForecastPage/sections/WeeklyForecastPanel';

type RangeKey = '120' | '24' | '48' | '7';

const RANGE_OPTIONS: Array<{ id: RangeKey; label: string; hint: string }> = [
  { id: '120', label: '120 分钟', hint: '5 分钟插值精细视图，未来 2 小时降水节奏逐帧观察' },
  { id: '24', label: '24 小时', hint: '未来 24 小时温度、体感与逐小时降水变化' },
  { id: '48', label: '48 小时', hint: '未来 48 小时两日连续趋势对比' },
  { id: '7', label: '7 天', hint: '未来 7 天温度区间、均温曲线与降水分布' },
];

function parseRange(raw: string | null): RangeKey {
  if (raw === '120' || raw === '24' || raw === '48' || raw === '7') return raw;
  return '24';
}

export default function ForecastPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { location } = useWeather();
  const activeRange = parseRange(searchParams.get('range'));
  const activeOption = RANGE_OPTIONS.find((option) => option.id === activeRange) ?? RANGE_OPTIONS[1];
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const tabListRef = useRef<HTMLDivElement | null>(null);
  const [focusedIndex, setFocusedIndex] = useState(() =>
    Math.max(0, RANGE_OPTIONS.findIndex((option) => option.id === activeRange)),
  );

  const selectRange = (range: RangeKey) => {
    const next = new URLSearchParams(searchParams);
    next.set('range', range);
    setSearchParams(next, { replace: false });
    const idx = RANGE_OPTIONS.findIndex((option) => option.id === range);
    if (idx >= 0) setFocusedIndex(idx);
  };

  const scrollTabInsideStrip = (index: number) => {
    const item = tabRefs.current[index];
    if (!item) return;
    const scroller = item.parentElement;
    if (!scroller) return;
    const itemStart = item.offsetLeft;
    const itemEnd = itemStart + item.offsetWidth;
    const viewStart = scroller.scrollLeft;
    const viewEnd = viewStart + scroller.clientWidth;
    let targetLeft: number | null = null;
    if (itemStart < viewStart) {
      targetLeft = Math.max(0, itemStart - 12);
    } else if (itemEnd > viewEnd) {
      targetLeft = itemEnd - scroller.clientWidth + 12;
    }
    if (targetLeft !== null) {
      const maxScroll = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
      scroller.scrollTo({ left: Math.min(targetLeft, maxScroll), behavior: 'auto' });
    }
  };

  // Manual activation tabs (Modern Web Guidance): arrows move focus only; Enter/Space activates.
  const handleTabListKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const currentIndex = Math.max(0, tabRefs.current.findIndex((node) => node === document.activeElement));
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % RANGE_OPTIONS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + RANGE_OPTIONS.length) % RANGE_OPTIONS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = RANGE_OPTIONS.length - 1;
    else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (tabRefs.current[currentIndex]) {
        selectRange(RANGE_OPTIONS[currentIndex].id);
        scrollTabInsideStrip(currentIndex);
      }
      return;
    }
    if (nextIndex === null) return;
    event.preventDefault();
    const target = tabRefs.current[nextIndex];
    if (target) {
      target.focus({ preventScroll: true });
      setFocusedIndex(nextIndex);
      scrollTabInsideStrip(nextIndex);
    }
  };

  return (
    <div className="min-w-0 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[28px] font-bold leading-tight tracking-[-0.025em] text-foreground sm:text-[34px]">
            分时预报
          </h1>
          <p className="mt-1.5 max-w-xl text-[14px] leading-relaxed text-muted-foreground">
            在 5 分钟精细降水、逐小时共识与 7 天趋势之间无缝切换，图表与时间轴保持本地隔离滚动。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/cloudmap"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--fill-2)] px-3.5 text-[14px] font-medium text-foreground transition-colors hover:bg-[var(--fill)] sm:min-h-10"
          >
            <MapPin className="size-4 text-accent-text" strokeWidth={2} />
            <span className="max-w-[120px] truncate">{location.name}</span>
            <Radar className="ml-1 size-3.5 text-muted-foreground" strokeWidth={2} />
          </Link>
          <TemperatureModeToggle />
        </div>
      </div>

      <section className="min-w-0" aria-label="预报时间范围切换">
        <div className="min-w-0">
          <div
            ref={tabListRef}
            role="tablist"
            aria-label="时间范围"
            onKeyDown={handleTabListKeyDown}
            className="no-scrollbar apple-segmented w-full max-w-full overflow-x-auto sm:w-fit"
          >
            {RANGE_OPTIONS.map((option, index) => {
              const active = activeRange === option.id;
              return (
                <button
                  key={option.id}
                  ref={(el) => {
                    tabRefs.current[index] = el;
                  }}
                  id={`forecast-tab-${option.id}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-controls="forecast-panel"
                  tabIndex={active || focusedIndex === index ? 0 : -1}
                  onClick={() => selectRange(option.id)}
                  onFocus={() => setFocusedIndex(index)}
                  className={cn(
                    'apple-segment min-h-11 flex-1 px-4 text-[14px] sm:min-h-9 sm:flex-none',
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>
        <p className="mt-2.5 px-1 text-[12px] text-muted-foreground">
          当前视图：<span className="font-medium text-foreground">{activeOption.label}</span> · {activeOption.hint}
          <span className="ml-2 hidden text-muted-foreground sm:inline"></span>
        </p>
      </section>

      <div
        id="forecast-panel"
        role="tabpanel"
        aria-labelledby={`forecast-tab-${activeRange}`}
        className="min-w-0 outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)]"
      >
        {activeRange === '120' ? <PrecipDetailPanel /> : null}
        {activeRange === '24' ? <HourlyForecastPanel range={24} /> : null}
        {activeRange === '48' ? <HourlyForecastPanel range={48} /> : null}
        {activeRange === '7' ? <WeeklyForecastPanel /> : null}
      </div>

      <nav aria-label="其他查看入口" className="apple-list-group">
        <Link to="/cloudmap" className="apple-list-row transition-colors hover:bg-[var(--fill-1)]">
          <span className="flex items-center gap-2.5 text-[14px] font-medium text-foreground">
            <Radar className="size-4 text-accent-text" strokeWidth={2} />
            在降水云图上看雨团移动与到达时间
          </span>
          <span className="text-[12px] text-muted-foreground">前往云图</span>
        </Link>
        <Link to="/" className="apple-list-row transition-colors hover:bg-[var(--fill-1)]">
          <span className="flex items-center gap-2.5 text-[14px] font-medium text-foreground">
            <CloudSun className="size-4 text-accent-text" strokeWidth={2} />
            返回今日天气概览
          </span>
          <span className="text-[12px] text-muted-foreground">首页</span>
        </Link>
      </nav>
    </div>
  );
}
