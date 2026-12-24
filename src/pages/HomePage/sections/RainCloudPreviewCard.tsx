import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, CloudRain } from 'lucide-react';
import MiniAmapMap from '@/components/MiniAmapMap';
import { useWeather } from '@/context/weather-context';
import { formatLocalClock } from '@/lib/cycle';
import { fetchRainViewerMeta } from '@/lib/radar';

interface IPreviewRadar {
  host: string;
  path: string;
  time: number;
}

export default function RainCloudPreviewCard() {
  const { location, cycle, nowcast } = useWeather();
  const [radar, setRadar] = useState<IPreviewRadar | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    if (document.hidden) return;
    const controller = new AbortController();
    let active = true;
    fetchRainViewerMeta(controller.signal)
      .then((meta) => {
        if (!active) return;
        const latestObserved = meta.frames[meta.frames.length - 1];
        if (!latestObserved?.path) {
          setState((prev) => (prev === 'ready' ? prev : 'error'));
          return;
        }
        setRadar({ host: meta.host, path: latestObserved.path, time: latestObserved.time * 1000 });
        setState('ready');
      })
      .catch(() => {
        // Keep the last good radar preview visible when a background refresh fails.
        if (active) setState((prev) => (prev === 'ready' ? prev : 'error'));
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [cycle.cycleKey]);

  return (
    <Link
      to="/cloudmap"
      className="sky-card sky-card-interactive group relative flex min-h-[380px] min-w-0 flex-col overflow-hidden focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
      aria-label="打开降水云团地图"
    >
      <div className="relative min-h-[210px] flex-1 bg-[var(--fill-1)]">
        <div className="absolute inset-0 overflow-hidden">
          <MiniAmapMap
            location={location}
            radarHost={radar?.host}
            radarPath={radar?.path}
            radarOpacity={0.8}
          />
        </div>
        <div className="glass-map-hud pointer-events-none absolute left-4 top-4 z-[500] inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium text-foreground">
          <span
            className={
              state === 'ready'
                ? 'size-2 rounded-full bg-[var(--green)]'
                : 'size-2 rounded-full bg-[var(--orange)]'
            }
          />
          {state === 'ready' && radar
            ? `雷达实况 ${formatLocalClock(radar.time)}`
            : state === 'error'
              ? '地图实时查看'
              : '同步雷达中'}
        </div>
      </div>

      <div className="relative z-10 bg-card px-5 py-4 sm:px-6 sm:py-5">
        <div className="flex items-center justify-between gap-3">
          <p className="flex items-center gap-1.5 text-[12px] font-semibold text-muted-foreground">
            <CloudRain className="size-3.5" strokeWidth={2} />
            降水云团实况 · {location.name}
          </p>
          <span className="text-[12px] font-medium text-accent-text">打开地图</span>
        </div>
        <div className="mt-2 flex items-center justify-between gap-3">
          <p className="line-clamp-2 min-w-0 flex-1 text-[15px] font-medium leading-snug text-foreground">
            {nowcast?.headline ?? '查看正在下雨的云团、面积与移动方向'}
          </p>
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent-fill)] text-white transition-transform duration-200 group-hover:scale-105 group-active:scale-95">
            <ArrowUpRight className="size-[18px]" strokeWidth={2.2} />
          </span>
        </div>
      </div>
    </Link>
  );
}
