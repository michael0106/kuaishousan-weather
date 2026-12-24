import { useEffect, useRef, useState } from 'react';
import { Check, ChevronRight, Crosshair, LoaderCircle, MapPin, Search, SearchX, CircleX } from 'lucide-react';
import { searchLocations } from '@/api/weather';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useWeather } from '@/context/weather-context';
import { PRESET_LOCATIONS } from '@/data/presets';
import { formatErrorMessage, isAbortError } from '@/lib/http';
import { cn } from '@/lib/utils';
import type { ILocation } from '@/types/weather';

interface LocationSearchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const EMPTY_RESULTS: ILocation[] = [];

interface ISearchState {
  query: string;
  results: ILocation[];
  error: string | null;
}

const INITIAL_SEARCH: ISearchState = { query: '', results: EMPTY_RESULTS, error: null };

export default function LocationSearchDialog({ open, onOpenChange }: LocationSearchDialogProps) {
  const { location, selectLocation } = useWeather();
  const [query, setQuery] = useState('');
  const [searchState, setSearchState] = useState<ISearchState>(INITIAL_SEARCH);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const openRef = useRef(open);

  const keyword = query.trim();
  const showSpinner = Boolean(keyword) && searchState.query !== keyword;

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  useEffect(() => {
    if (!keyword) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      searchLocations(keyword, controller.signal)
        .then((next) => {
          if (controller.signal.aborted) return;
          setSearchState({ query: keyword, results: next, error: null });
        })
        .catch((caught: unknown) => {
          if (controller.signal.aborted || isAbortError(caught)) return;
          setSearchState({
            query: keyword,
            results: EMPTY_RESULTS,
            error: formatErrorMessage(caught, '城市搜索失败，请稍后重试'),
          });
        });
    }, 320);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [keyword]);

  const filteredPresets = PRESET_LOCATIONS.filter(
    (place) => place.name.includes(keyword) || (place.admin1 ?? '').includes(keyword),
  );
  const displayResults = keyword ? searchState.results : filteredPresets;
  const searchError = keyword && searchState.query === keyword ? searchState.error : null;

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      openRef.current = false;
      setQuery('');
      setSearchState(INITIAL_SEARCH);
      setGeoError(null);
      setLocating(false);
    }
    onOpenChange(nextOpen);
  }

  function handleSelect(next: ILocation) {
    selectLocation(next);
    handleOpenChange(false);
  }

  function handleLocate() {
    if (!('geolocation' in navigator)) {
      setGeoError('当前浏览器不支持定位，请直接搜索城市');
      return;
    }
    setGeoError(null);
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (!openRef.current) return;
        const latitude = Number(position.coords.latitude.toFixed(5));
        const longitude = Number(position.coords.longitude.toFixed(5));
        const next: ILocation = {
          id: 'current-location',
          name: '我的位置',
          admin1: `${latitude.toFixed(2)}°N · ${longitude.toFixed(2)}°E`,
          country: '浏览器定位',
          latitude,
          longitude,
        };
        setLocating(false);
        handleSelect(next);
      },
      (geoErrorInfo) => {
        if (!openRef.current) return;
        setLocating(false);
        if (geoErrorInfo.code === geoErrorInfo.PERMISSION_DENIED) {
          setGeoError('未获得定位权限，可在浏览器设置中允许定位，或直接搜索城市');
        } else if (geoErrorInfo.code === geoErrorInfo.TIMEOUT) {
          setGeoError('定位超时，请重试或直接搜索城市');
        } else {
          setGeoError('当前位置暂时不可用，请直接搜索城市');
        }
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="flex max-h-[92dvh] flex-col gap-0 overflow-hidden bg-[var(--bg-grouped)] p-0 sm:max-w-[500px]">
        <DialogHeader className="shrink-0 px-5 pt-3 pb-3 text-left sm:px-6 sm:pt-6">
          <DialogTitle>选择城市</DialogTitle>
          <DialogDescription className="text-[13px]">
            搜索城市，查看当地实况、分时预报与降水云图
          </DialogDescription>
        </DialogHeader>

        <div className="shrink-0 space-y-3 px-4 sm:px-5">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 size-[17px] -translate-y-1/2 text-muted-foreground"
              strokeWidth={2}
            />
            <Input
              autoFocus
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="城市名称、拼音或英文，如 北京"
              className="pl-10 pr-11"
              aria-label="搜索城市"
              aria-busy={showSpinner}
            />
            {showSpinner ? (
              <LoaderCircle
                className={`pointer-events-none absolute top-1/2 size-4 -translate-y-1/2 text-accent-text motion-safe:animate-spin ${query ? 'right-11' : 'right-3.5'}`}
                aria-hidden="true"
              />
            ) : null}
            {query ? (
              <button
                type="button"
                aria-label="清空搜索"
                onClick={() => {
                  setQuery('');
                  setSearchState(INITIAL_SEARCH);
                }}
                className="absolute right-0.5 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground"
              >
                <CircleX className="size-4" strokeWidth={2} />
              </button>
            ) : null}
          </div>

          <div className="apple-list-group">
            <button
              type="button"
              onClick={handleLocate}
              disabled={locating}
              className="apple-list-row w-full text-left transition-colors active:bg-[var(--fill-1)] disabled:cursor-wait disabled:opacity-60"
            >
              <span className="flex min-w-0 items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[color-mix(in_srgb,var(--accent-fill)_12%,transparent)] text-accent-text">
                  {locating ? (
                    <LoaderCircle className="size-[18px] motion-safe:animate-spin" />
                  ) : (
                    <Crosshair className="size-[18px]" strokeWidth={2} />
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block text-[15px] font-medium text-foreground">
                    {locating ? '正在定位…' : '使用我的当前位置'}
                  </span>
                  <span className="mt-0.5 block text-[12px] text-muted-foreground">仅在你点击时读取一次位置</span>
                </span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-[var(--label-3)]" />
            </button>
          </div>

          {geoError ? (
            <p
              role="alert"
              className="rounded-[14px] bg-warning/10 px-3.5 py-2.5 text-[13px] leading-relaxed text-warning"
            >
              {geoError}
            </p>
          ) : null}
        </div>

        <div className="mt-3 flex min-h-0 flex-1 flex-col px-4 pb-4 sm:px-5 sm:pb-5">
          <div className="mb-2 flex shrink-0 items-center justify-between px-1">
            <span className="text-[12px] font-medium text-muted-foreground">
              {keyword ? '搜索结果' : '常用城市'}
            </span>
            <span className="text-[11px] text-muted-foreground">Open-Meteo 地理编码</span>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain sm:max-h-[300px]">
            {searchError ? (
              <p
                role="alert"
                className="rounded-[14px] bg-destructive/10 px-4 py-3 text-[14px] text-destructive"
              >
                {searchError}
              </p>
            ) : null}

            {!searchError && displayResults.length === 0 && keyword && !showSpinner ? (
              <div className="flex flex-col items-center gap-2 rounded-[16px] bg-[var(--card)] px-4 py-10 text-center">
                <SearchX className="size-7 text-muted-foreground" strokeWidth={1.8} />
                <p className="text-[15px] font-medium text-foreground">没有找到匹配的城市</p>
                <p className="text-[13px] text-muted-foreground">试试输入城市拼音、英文名或更完整的名称</p>
              </div>
            ) : null}

            {displayResults.length > 0 ? (
              <div
                className={cn(
                  'apple-list-group transition-opacity duration-200',
                  showSpinner && 'opacity-55',
                )}
              >
                {displayResults.map((place) => {
                  const isCurrent = place.id === location.id;
                  const region = [place.admin1, place.country].filter(Boolean).join(' · ');
                  return (
                    <button
                      key={place.id}
                      type="button"
                      onClick={() => handleSelect(place)}
                      aria-current={isCurrent ? 'true' : undefined}
                      className="apple-list-row w-full text-left transition-colors hover:bg-[var(--fill-1)] active:bg-[var(--fill-2)]"
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <MapPin
                          className={cn('size-4 shrink-0', isCurrent ? 'text-accent-text' : 'text-muted-foreground')}
                          strokeWidth={2}
                        />
                        <span className="min-w-0">
                          <span className="block truncate text-[15px] font-medium text-foreground">{place.name}</span>
                          <span className="mt-0.5 block truncate text-[12px] text-muted-foreground">
                            {region || `${place.latitude.toFixed(2)}°, ${place.longitude.toFixed(2)}°`}
                          </span>
                        </span>
                      </span>
                      {isCurrent ? (
                        <>
                          <Check className="size-4 shrink-0 text-accent-text" strokeWidth={2.4} />
                          <span className="sr-only">当前城市</span>
                        </>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            ) : null}

            {!keyword && displayResults.length === 0 ? (
              <div className="rounded-[16px] bg-[var(--card)] px-4 py-8 text-center text-[14px] text-muted-foreground">
                输入城市名称开始搜索
              </div>
            ) : null}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
