import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { ChevronDown, Clock3, MapPin, Radar, RefreshCw } from 'lucide-react';
import LocationSearchDialog from '@/components/LocationSearchDialog';
import { NAV_ITEMS } from '@/components/navigation';
import { useWeather } from '@/context/weather-context';
import { formatLocalClock } from '@/lib/cycle';
import { cn } from '@/lib/utils';

export default function AppHeader() {
  const { location, refresh, refreshing, loading, forecast, snapshot, cycle, tempMode } = useWeather();
  const [searchOpen, setSearchOpen] = useState(false);
  const snapshotClock = formatLocalClock(snapshot?.generatedAt ?? snapshot?.cycleStart ?? cycle.cycleStart);
  const isStale = Boolean(snapshot && snapshot.cycleKey !== cycle.cycleKey);
  const tempSuffix = tempMode === 'feels' ? '体感' : '气温';
  const syncLabel = refreshing
    ? '正在同步'
    : !snapshot
      ? '等待数据'
      : isStale
        ? '待同步'
        : `${snapshotClock} 快照`;
  const syncHint = refreshing
    ? '正在后台同步天气数据，完成后静默更新，不弹窗打扰'
    : isStale || !snapshot
      ? '当前快照非最新周期，点击立即同步'
      : '每 15 分钟自动更新；页面切到后台时暂停同步，回到页面后静默更新，点击可立即检查';

  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/88 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-[1360px] items-center justify-between gap-2 px-4 sm:gap-3 sm:px-6 lg:px-8">
        <Link to="/" className="flex shrink-0 items-center gap-2.5" aria-label="快收伞（Open彩云）首页">
          <span className="relative flex size-9 items-center justify-center rounded-[12px] border border-primary/25 bg-primary/10 text-primary">
            <Radar className="size-[19px]" strokeWidth={1.9} />
            <span className="absolute -right-0.5 -top-0.5 size-2 rounded-full border border-background bg-chart-2" />
          </span>
          <span className="leading-none">
            <span className="block text-[17px] font-semibold tracking-[0.08em]">快收伞</span>
            <span className="mt-1 hidden text-[9px] font-semibold tracking-[0.2em] text-muted-foreground xl:block">
              Open彩云
            </span>
          </span>
        </Link>

        <nav
          aria-label="主导航"
          className="hidden items-center gap-1 rounded-full border border-border/80 bg-card/70 p-1 md:flex"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex min-h-10 items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                  )
                }
              >
                <Icon className="size-[15px]" strokeWidth={2} />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={refresh}
            disabled={refreshing}
            aria-label={`天气状态：${syncLabel}，${tempSuffix}口径。${syncHint}`}
            className={cn(
              'hidden min-h-10 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] transition-colors lg:inline-flex',
              isStale || !snapshot
                ? 'border-warning/40 bg-warning/10 text-warning hover:bg-warning/15'
                : 'border-border/80 bg-card/65 text-muted-foreground hover:bg-secondary hover:text-foreground',
            )}
            title={syncHint}
          >
            {refreshing ? (
              <RefreshCw className="size-3.5 animate-spin text-primary" />
            ) : (
              <Clock3 className={cn('size-3.5', isStale ? 'text-warning' : 'text-primary')} />
            )}
            <span className="tabular-nums">{syncLabel}</span>
            <span className="text-muted-foreground/60">·</span>
            <span>{tempSuffix}</span>
          </button>
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="flex min-h-11 min-w-0 max-w-[118px] items-center gap-1.5 rounded-full border border-border bg-card/75 px-2.5 py-2 text-sm transition-colors hover:bg-secondary sm:max-w-[220px] sm:px-3 lg:min-h-10"
            aria-label={`切换城市，当前为 ${location.name}`}
          >
            <MapPin className="size-4 shrink-0 text-primary" />
            <span className="truncate font-medium">{location.name}</span>
            <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
          </button>
          <button
            type="button"
            onClick={refresh}
            disabled={refreshing || (loading && !forecast)}
            className="flex size-11 shrink-0 items-center justify-center rounded-full border border-border bg-card/75 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:cursor-wait disabled:opacity-55 sm:size-10"
            aria-label="立即同步天气数据"
            title="立即同步：同一 15 分钟周期内直接确认最新缓存"
          >
            <RefreshCw className={cn('size-4', refreshing && 'animate-spin')} />
          </button>
        </div>
      </div>

      <LocationSearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
    </header>
  );
}
