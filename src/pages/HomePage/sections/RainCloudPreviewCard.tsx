import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Radar } from 'lucide-react';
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
  const { location, cycle } = useWeather();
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
      className="group relative flex min-h-[360px] min-w-0 flex-col justify-between overflow-hidden rounded-[24px] border border-border bg-secondary p-5 sm:p-6"
      aria-label="打开降水云团地图"
    >
      <div aria-hidden="true" className="absolute inset-0 bg-background">
        <div className="absolute inset-0 overflow-hidden opacity-[0.92]">
          <MiniAmapMap
            location={location}
            radarHost={radar?.host}
            radarPath={radar?.path}
            radarOpacity={0.78}
          />
        </div>
        <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-background via-background/35 to-background/35" />
        <div className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-foreground/8" />
      </div>

      <div className="pointer-events-none relative z-10 flex items-start justify-between gap-3">
        <div>
          <p className="font-display text-[11px] font-semibold tracking-[0.22em] text-primary">
            LIVE RAIN CELLS · 降水云团
          </p>
          <h2 className="mt-1 text-lg font-semibold sm:text-xl">降水云团实况</h2>
        </div>
        <span className="flex items-center gap-1.5 rounded-full border border-foreground/12 bg-background/55 px-2.5 py-1 text-[11px] font-medium backdrop-blur-md">
          <span className="relative flex size-1.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
            <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
          </span>
          {state === 'ready' && radar ? `实况 ${formatLocalClock(radar.time)}` : state === 'error' ? '地图实时查看' : '同步中'}
        </span>
      </div>

      <div className="pointer-events-none relative z-10 mt-28">
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-foreground/78">
          <span className="flex items-center gap-1.5 rounded-full bg-background/55 px-2.5 py-1 backdrop-blur-md">
            <Radar className="size-3.5 text-primary" />
            高德底图 · 雷达回波（RainViewer 演示回退）
          </span>
          <span className="rounded-full bg-background/55 px-2.5 py-1 backdrop-blur-md">正在下雨的云团</span>
        </div>
        <div className="mt-3 flex items-end justify-between gap-3">
          <p className="max-w-[290px] text-sm leading-relaxed text-foreground/82">
            默认只显示成规模降雨回波：点开看雨团面积、测雨强、移动方向与未来 30 / 60 分钟外推范围。
          </p>
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5">
            <ArrowUpRight className="size-5" />
          </span>
        </div>
      </div>
    </Link>
  );
}