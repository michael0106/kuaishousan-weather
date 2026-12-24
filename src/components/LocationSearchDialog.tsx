import { useEffect, useRef, useState } from 'react';
import { Crosshair, LoaderCircle, MapPin, Search, SearchX } from 'lucide-react';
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
      <DialogContent className="flex max-h-[min(660px,92dvh)] flex-col gap-0 overflow-hidden rounded-[24px] border-border bg-popover p-0 sm:max-w-[520px]">
        <DialogHeader className="shrink-0 border-b border-border px-5 pb-4 pt-5 text-left">
          <DialogTitle className="text-lg font-semibold">选择城市</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            搜索全球城市，查看当地的卫星云图与分时降水
          </DialogDescription>
        </DialogHeader>

        <div className="shrink-0 space-y-3 px-5 pt-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="输入城市名，如 北京、上海、东京"
              className="h-11 rounded-2xl border-input bg-secondary pl-10 pr-10 text-sm placeholder:text-muted-foreground"
              aria-label="搜索城市"
              aria-busy={showSpinner}
            />
            {showSpinner ? (
              <LoaderCircle className="absolute right-3.5 top-1/2 size-4 -translate-y-1/2 animate-spin text-primary" />
            ) : null}
          </div>

          <button
            type="button"
            onClick={handleLocate}
            disabled={locating}
            className="flex min-h-11 w-full items-center justify-between rounded-2xl border border-border bg-card px-3.5 py-3 text-left transition-colors hover:bg-secondary disabled:cursor-wait disabled:opacity-70"
          >
            <span className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-xl bg-primary/12 text-primary">
                {locating ? (
                  <LoaderCircle className="size-4 animate-spin" />
                ) : (
                  <Crosshair className="size-4" />
                )}
              </span>
              <span>
                <span className="block text-sm font-medium">{locating ? '正在定位…' : '使用我的当前位置'}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">需要浏览器授予定位权限</span>
              </span>
            </span>
            <span className="text-xs font-medium text-primary">定位</span>
          </button>

          {geoError ? (
            <p
              role="alert"
              className="rounded-2xl border border-warning/35 bg-warning/10 px-3.5 py-2.5 text-xs leading-relaxed text-warning"
            >
              {geoError}
            </p>
          ) : null}
        </div>

        <div className="mt-3 flex min-h-0 flex-1 flex-col px-5 pb-5">
          <div className="mb-2 flex shrink-0 items-center justify-between">
            <span className="text-[11px] font-semibold tracking-[0.16em] text-muted-foreground">
              {keyword ? '搜索结果' : '常用城市'}
            </span>
            <span className="text-[11px] text-muted-foreground">Open-Meteo 地理编码</span>
          </div>

          <div className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain pr-1 sm:max-h-[300px]">
            {searchError ? (
              <p
                role="alert"
                className="rounded-2xl border border-destructive/25 bg-destructive/8 px-4 py-3 text-sm text-destructive"
              >
                {searchError}
              </p>
            ) : null}

            {!searchError && displayResults.length === 0 && keyword && !showSpinner ? (
              <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border px-4 py-10 text-center">
                <SearchX className="size-7 text-muted-foreground" strokeWidth={1.6} />
                <p className="text-sm font-medium">没有找到匹配的城市</p>
                <p className="text-xs text-muted-foreground">试试输入城市拼音、英文名或更完整的名称</p>
              </div>
            ) : null}

            <div className={cn('space-y-1 transition-opacity', showSpinner && displayResults.length > 0 && 'opacity-45')}>
              {displayResults.map((place) => {
                const isCurrent = place.id === location.id;
                const region = [place.admin1, place.country].filter(Boolean).join(' · ');
                return (
                  <button
                    key={place.id}
                    type="button"
                    onClick={() => handleSelect(place)}
                    className="flex min-h-11 w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-secondary"
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-muted-foreground">
                      <MapPin className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{place.name}</span>
                      <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                        {region || `${place.latitude.toFixed(2)}°, ${place.longitude.toFixed(2)}°`}
                      </span>
                    </span>
                    {isCurrent ? (
                      <span className="shrink-0 rounded-full bg-primary/12 px-2.5 py-1 text-[11px] font-medium text-primary">
                        当前
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            {!keyword && displayResults.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
                输入城市名称开始搜索
              </div>
            ) : null}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
