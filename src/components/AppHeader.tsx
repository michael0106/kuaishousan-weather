import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  ChevronDown,
  MapPin,
  Monitor,
  Moon,
  Palette,
  RefreshCw,
  Search,
  Sun,
} from 'lucide-react';
import brandIconUrl from '@/assets/brand-icon.svg';
import LocationSearchDialog from '@/components/LocationSearchDialog';
import { NAV_ITEMS } from '@/components/navigation';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Switch } from '@/components/ui/switch';
import { useAppearance, type AppearanceTheme } from '@/context/appearance-context';
import { useWeather } from '@/context/weather-context';
import { PRESET_LOCATIONS } from '@/data/presets';
import { formatLocalClock } from '@/lib/cycle';
import { cn } from '@/lib/utils';

const THEME_OPTIONS: Array<{ value: AppearanceTheme; label: string; icon: typeof Sun }> = [
  { value: 'system', label: '跟随系统', icon: Monitor },
  { value: 'light', label: '浅色', icon: Sun },
  { value: 'dark', label: '深色', icon: Moon },
];

export default function AppHeader() {
  const {
    location,
    selectLocation,
    refresh,
    refreshing,
    loading,
    forecast,
    snapshot,
    cycle,
    tempMode,
  } = useWeather();
  const {
    theme,
    resolvedTheme,
    setAppearanceTheme,
    reduceMotion,
    setReduceMotion,
    colorBlind,
    setColorBlind,
  } = useAppearance();
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const snapshotClock = formatLocalClock(snapshot?.generatedAt ?? cycle.cycleStart);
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

  const presetChoices = PRESET_LOCATIONS.slice(0, 6);
  const handlePresetChange = (id: string) => {
    const next = PRESET_LOCATIONS.find((item) => item.id === id);
    if (next) selectLocation(next);
  };

  return (
    <header className="app-header-bar sticky top-0 z-40 pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between gap-2 px-4 sm:gap-3 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="flex shrink-0 items-center gap-2.5 rounded-xl py-1 outline-none focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
          aria-label="快收伞（Open彩云）首页"
        >
          <img
            src={brandIconUrl}
            alt=""
            className="size-9 shrink-0 rounded-[11px] shadow-[0_2px_10px_-3px_rgba(20,24,46,0.45)] ring-1 ring-black/[0.06] dark:ring-white/10"
          />
          <span className="leading-tight">
            <span className="block text-[16px] font-semibold tracking-[-0.01em] text-foreground">快收伞</span>
            <span className="hidden text-[11px] text-muted-foreground sm:block">Open彩云</span>
          </span>
        </Link>

        <nav
          aria-label="主导航"
          className="apple-segmented hidden md:inline-flex"
        >
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'apple-segment min-h-8 min-w-[86px] px-3.5 py-1 text-[14px]',
                  isActive && 'bg-[var(--segment-selected)] text-foreground shadow-[var(--shadow-segment)]',
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex min-w-0 items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={refresh}
            disabled={refreshing}
            aria-label={`天气状态：${syncLabel}，${tempSuffix}口径。${syncHint}`}
            className={cn(
              'hidden min-h-9 items-center gap-2 rounded-full bg-[var(--fill-2)] px-3 text-[12px] font-medium transition-colors xl:inline-flex',
              isStale || !snapshot
                ? 'text-foreground hover:bg-[var(--fill)]'
                : 'text-muted-foreground hover:bg-[var(--fill)] hover:text-foreground',
            )}
            title={syncHint}
          >
            <span
              className={cn(
                'size-2 rounded-full',
                refreshing || !snapshot ? 'bg-[var(--accent)]' : isStale ? 'bg-[var(--orange)]' : 'bg-[var(--green)]',
              )}
            />
            <span className="tabular-nums">{syncLabel}</span>
          </button>

          {/* City switcher menu */}
          <DropdownMenu modal={false} open={menuOpen} onOpenChange={setMenuOpen}>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={`切换城市，当前为 ${location.name}`}
                className="flex min-h-11 min-w-0 max-w-[136px] items-center gap-1.5 rounded-full px-2.5 text-[14px] font-medium text-foreground transition-all hover:bg-[var(--fill-1)] active:scale-[0.97] sm:max-w-[190px] sm:px-3 md:min-h-10"
              >
                <MapPin className="size-4 shrink-0 text-accent-text" strokeWidth={2} />
                <span className="truncate">{location.name}</span>
                <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" strokeWidth={2} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>常用城市</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={location.id} onValueChange={handlePresetChange}>
                {presetChoices.map((place) => (
                  <DropdownMenuRadioItem key={place.id} value={place.id}>
                    <span className="flex-1">{place.name}</span>
                    {place.admin1 ? (
                      <span className="ml-2 text-[11px] text-muted-foreground group-data-[highlighted]:text-white">
                        {place.admin1}
                      </span>
                    ) : null}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={(event) => {
                  event.preventDefault();
                  setMenuOpen(false);
                  window.setTimeout(() => setSearchOpen(true), 0);
                }}
              >
                <Search className="size-4" strokeWidth={2} />
                搜索更多城市…
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Appearance & accessibility popover */}
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-label="外观与显示设置"
                title="外观与显示"
                className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-all hover:bg-[var(--fill-1)] hover:text-foreground active:scale-95 sm:size-10"
              >
                <Palette className="size-[19px]" strokeWidth={1.8} />
              </button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              sideOffset={8}
              className="w-[304px] border-card-border bg-popover p-4 backdrop-blur-none"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[15px] font-semibold text-foreground">外观与显示</p>
                  <p className="mt-0.5 text-[12px] text-muted-foreground">
                    当前：{theme === 'system' ? (resolvedTheme === 'dark' ? '跟随系统 · 深色' : '跟随系统 · 浅色') : theme === 'dark' ? '深色模式' : '浅色模式'}
                  </p>
                </div>
              </div>

              <div
                role="group"
                aria-label="外观模式"
                className="mt-3 grid grid-cols-3 gap-0.5 rounded-[12px] bg-[var(--segment-track)] p-[2px]"
              >
                {THEME_OPTIONS.map((option) => {
                  const Icon = option.icon;
                  const active = theme === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setAppearanceTheme(option.value)}
                      className={cn(
                        'apple-segment py-1.5 text-[12px]',
                        active && 'bg-[var(--segment-selected)] text-foreground shadow-[var(--shadow-segment)]',
                      )}
                    >
                      <Icon className="mr-1 size-3.5" strokeWidth={2} />
                      {option.label}
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 space-y-3">
                <div className="apple-list-group">
                  <div className="apple-list-row">
                    <div className="min-w-0">
                      <label htmlFor="header-reduce-motion" className="block cursor-pointer text-[14px] font-medium text-foreground">
                        减少动态效果
                      </label>
                      <p className="text-[11px] leading-snug text-muted-foreground">减弱过渡与地图动画</p>
                    </div>
                    <Switch
                      id="header-reduce-motion"
                      checked={reduceMotion}
                      onCheckedChange={setReduceMotion}
                      aria-label="减少动态效果"
                    />
                  </div>
                </div>

                <div className="apple-list-group">
                  <div className="apple-list-row">
                    <div className="min-w-0">
                      <label htmlFor="header-color-blind" className="block cursor-pointer text-[14px] font-medium text-foreground">
                        色盲友好色板
                      </label>
                      <p className="text-[11px] leading-snug text-muted-foreground">Okabe–Ito 雨强色阶</p>
                    </div>
                    <Switch
                      id="header-color-blind"
                      checked={colorBlind}
                      onCheckedChange={setColorBlind}
                      aria-label="色盲友好色板"
                    />
                  </div>
                </div>
              </div>
            </PopoverContent>
          </Popover>

          <button
            type="button"
            onClick={refresh}
            disabled={refreshing || (loading && !forecast)}
            className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-all hover:bg-[var(--fill-1)] hover:text-foreground active:scale-95 disabled:cursor-wait disabled:opacity-50 sm:size-10"
            aria-label="立即同步天气数据"
            title="立即同步：同一 15 分钟周期内直接确认最新缓存"
          >
            <RefreshCw className={cn('size-[18px]', refreshing && 'motion-safe:animate-spin')} strokeWidth={1.9} />
          </button>
        </div>
      </div>

      <LocationSearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
    </header>
  );
}
